import { mkdir, readFile, rm, writeFile, appendFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  finishLog,
  INITIAL_STATE,
  interpretEntries,
  sessionMode,
  type LogEvent
} from '../src/main/logs/interpret'
import {
  listLogFolders,
  createLogsLocator,
  locateLogsDir,
  parseRegQuery,
  steamLibraries,
  type LocateDeps
} from '../src/main/logs/locate'
import { parseLogText } from '../src/main/logs/parseLog'
import { createLogWatcher } from '../src/main/logs/watcher'
import { createPlayerStore } from '../src/main/quests/playerStore'
import { tempDir } from './helpers'

const V = '1.0.1.0.41234'
const line = (time: string, category: string, message: string): string =>
  `2026-09-20 ${time}.123 +01:00|${V}|Info|${category}|${message}`

const questStarted = 'aaaaaaaaaaaaaaaaaaaaaaaa'
const questDone = 'bbbbbbbbbbbbbbbbbbbbbbbb'
const PMC = '6600000000000000000000aa'

function notification(time: string, body: object): string {
  return `${line(time, 'push-notifications', 'Got notification | ChatMessageReceived')}\n${JSON.stringify(body, null, 2)}`
}

const chat = (type: number, templateId: string, extra: object = {}) => ({
  type: 'new_message',
  eventId: 'e',
  message: { _id: 'm', type, templateId, dt: 1, ...extra }
})

const APPLICATION = [
  line('18:00:00', 'application', 'Session mode: Pve'),
  line('18:00:01', 'application', `SelectProfile ProfileId:${PMC} AccountId:1234567`),
  line('18:05:00', 'application', 'MatchingCompleted:4.2 real:95,5'),
  line(
    '18:05:01',
    'application',
    `TRACE-NetworkGameCreate profileStatus: 'Profileid: ${PMC}, Status: Busy, RaidMode: Online, Ip: 1.2.3.4, Port: 17000, Location: bigmap, Sid: x, GameMode: deathmatch, shortId: ABC123'`
  ),
  line('18:05:40', 'application', 'LocationLoaded:12.1 real:38.25'),
  line('18:06:00', 'application', 'GameStarted:1.0 real:1.0'),
  line('18:40:00', 'application', 'Something unrelated')
].join('\n')
/** The session's first two lines: its game mode (PvE) and the PMC's profile. */
const APPLICATION_HEAD = () => parseLogText(APPLICATION.split('\n').slice(0, 2).join('\n')).entries

const NOTIFICATIONS = [
  notification('18:02:00', chat(10, `${questStarted} description 5935c25fb3acc3127c3d8cd9 0`)),
  notification('18:03:00', chat(12, `${questDone} successMessageText 5935c25fb3acc3127c3d8cd9 0`)),
  notification(
    '18:04:00',
    chat(4, '5bdabfb886f7743e152e867e 0', {
      systemData: { buyerNickname: 'Buyer', soldItem: '5c0e531286f7747fa54205c2', itemCount: 2 },
      items: {
        stash: 's',
        data: [{ _id: 'r', _tpl: '5449016a4bdc2d6f028b456f', upd: { StackObjectsCount: 90000 } }]
      }
    })
  ),
  notification('18:04:30', chat(10, 'daily_task description 5935c25fb3acc3127c3d8cd9 0')),
  `${line('18:41:00', 'push-notifications', 'Got notification | UserMatchOver')}\n{\n  "location": "bigmap",\n  "shortId": "ABC123"\n}`
].join('\n')

describe('parseLogText', () => {
  it('splits entries and parses the JSON block under a notification', () => {
    const { entries, consumed } = parseLogText(NOTIFICATIONS)
    expect(entries).toHaveLength(5)
    expect(entries[0]).toMatchObject({
      t: Date.parse('2026-09-20T18:02:00.123+01:00'),
      message: `${V}|Info|push-notifications|Got notification | ChatMessageReceived`,
      json: { message: { type: 10 } }
    })
    expect(consumed).toBe(NOTIFICATIONS.length)
  })

  it('holds back the last entry of a file that may still be growing', () => {
    const text = `${APPLICATION}\n${line('18:50:00', 'application', 'half writ')}`
    const partial = parseLogText(text, false)
    expect(partial.entries).toHaveLength(7)
    expect(text.slice(partial.consumed)).toBe(line('18:50:00', 'application', 'half writ'))
    expect(parseLogText('no header yet', false)).toEqual({ entries: [], consumed: 0, starts: [] })
  })

  it('handles Windows line endings, times without an offset and broken JSON', () => {
    const text = '2026-09-20 10:00:00.000|v|Info|push|Got notification | ChatMessageReceived\r\n{ broken\r\n'
    const [entry] = parseLogText(text).entries
    expect(entry.t).toBe(new Date('2026-09-20T10:00:00.000').getTime())
    expect(entry.json).toBeNull()
  })
})

describe('interpretEntries', () => {
  const entries = [...parseLogText(APPLICATION).entries, ...parseLogText(NOTIFICATIONS).entries].sort(
    (a, b) => a.t - b.t
  )
  const { events, state } = interpretEntries(entries)

  it('reads quest starts and completions in the session’s game mode, skipping unknown ids', () => {
    expect(events.filter((e) => e.kind === 'quest')).toEqual([
      {
        kind: 'quest',
        t: Date.parse('2026-09-20T18:02:00.123+01:00'),
        mode: 'pve',
        questId: questStarted,
        status: 'started'
      },
      {
        kind: 'quest',
        t: Date.parse('2026-09-20T18:03:00.123+01:00'),
        mode: 'pve',
        questId: questDone,
        status: 'completed'
      }
    ])
  })

  it('reads flea sales with the buyer and the money received', () => {
    expect(events.find((e) => e.kind === 'fleaSold')).toMatchObject({
      mode: 'pve',
      itemId: '5c0e531286f7747fa54205c2',
      count: 2,
      buyer: 'Buyer',
      payment: { currency: 'RUB', amount: 90_000 }
    })
  })

  it('follows a raid from queue to end', () => {
    const raid = events.find((e): e is Extract<LogEvent, { kind: 'raid' }> => e.kind === 'raid')
    expect(raid?.raid).toEqual({
      map: 'bigmap',
      raidId: 'ABC123',
      side: 'pmc',
      online: true,
      queueSeconds: 95.5,
      loadSeconds: 38.25,
      foundAt: Date.parse('2026-09-20T18:05:01.123+01:00'),
      startedAt: Date.parse('2026-09-20T18:06:00.123+01:00'),
      endedAt: Date.parse('2026-09-20T18:41:00.123+01:00'),
      endedBy: 'matchOver',
      runId: Date.parse('2026-09-20T18:05:01.123+01:00')
    })
    expect(state).toMatchObject({ mode: 'pve', pmcProfileId: PMC, raid: null })
  })

  it('carries state across batches and marks other profiles as scav raids', () => {
    // In PvP: PvE's profiles don't match the menu's reliably (since 1.70.0, below).
    const pvp = APPLICATION.replace('Session mode: Pve', 'Session mode: Regular')
    const first = interpretEntries(parseLogText(pvp.split('\n').slice(0, 2).join('\n')).entries)
    const scavRaid = [
      line(
        '19:00:00',
        'application',
        "TRACE-NetworkGameCreate profileStatus: 'Profileid: 77aa, Status: Busy, Location: Woods, shortId: XYZ789'"
      ),
      line('19:30:00', 'push-notifications', 'Got notification | UserMatchOver')
    ].join('\n')
    const second = interpretEntries(parseLogText(scavRaid).entries, first.state)
    expect(second.events).toMatchObject([
      { kind: 'raid', mode: 'pvp', raid: { map: 'Woods', side: 'scav', online: false } }
    ])
    const pve = interpretEntries(APPLICATION_HEAD(), INITIAL_STATE)
    expect(interpretEntries(parseLogText(scavRaid).entries, pve.state).events).toMatchObject([
      { kind: 'raid', mode: 'pve', raid: { map: 'Woods', side: null } }
    ])
  })

  describe('ending raids the game doesn’t report over (since 1.70.0)', () => {
    const started = APPLICATION.split('\n').slice(0, 6).join('\n')
    const raidOf = (events: LogEvent[]) =>
      events.filter((e): e is Extract<LogEvent, { kind: 'raid' }> => e.kind === 'raid').map((e) => e.raid)

    it('ends one when the player is back in the menu', () => {
      for (const back of [
        `SelectProfile ProfileId:${PMC} AccountId:1234567`,
        'Init: pstrGameVersion: 1.0.1.0.41234'
      ]) {
        const text = `${started}\n${line('18:44:00', 'application', back)}`
        expect(raidOf(interpretEntries(parseLogText(text).entries).events)).toMatchObject([
          { map: 'bigmap', endedAt: Date.parse('2026-09-20T18:44:00.123+01:00'), endedBy: 'menu' }
        ])
      }
      // Not before it started: the profile line at the start of the session doesn't end anything.
      const early = interpretEntries(parseLogText(APPLICATION.split('\n').slice(0, 4).join('\n')).entries)
      expect(raidOf(early.events)).toEqual([])
      expect(early.state.raid).not.toBeNull()
    })

    it('ends one when the game’s log ends (closed or crashed), at the last entry', () => {
      const read = interpretEntries(
        parseLogText(`${started}\n${line('18:30:00', 'application', 'still in raid')}`).entries
      )
      const end = finishLog(read.state)
      expect(raidOf(end.events)).toMatchObject([
        { endedAt: Date.parse('2026-09-20T18:30:00.123+01:00'), endedBy: 'logsEnd' }
      ])
      expect(end.state.raid).toBeNull()
      // A match that never started is dropped.
      const queued = interpretEntries(parseLogText(APPLICATION.split('\n').slice(0, 4).join('\n')).entries)
      expect(finishLog(queued.state).events).toEqual([])
    })

    it('links the legs of a transit into one run, the first ending as the second is created', () => {
      const text = [
        started,
        line(
          '18:20:00',
          'application',
          `TRACE-NetworkGameCreate profileStatus: 'Profileid: ${PMC}, RaidMode: Online, Location: Woods, shortId: DEF456'`
        ),
        line('18:21:00', 'application', 'GameStarted:1.0 real:1.0'),
        `${line('18:41:00', 'push-notifications', 'Got notification | UserMatchOver')}\n{ "location": "Woods" }`,
        // Reported over twice: counted once.
        line('18:41:30', 'push-notifications', 'Got notification | UserMatchOver')
      ].join('\n')
      const raids = raidOf(interpretEntries(parseLogText(text).entries).events)
      const runId = Date.parse('2026-09-20T18:05:01.123+01:00')
      expect(raids).toMatchObject([
        { map: 'bigmap', endedBy: 'transit', endedAt: Date.parse('2026-09-20T18:20:00.123+01:00'), runId },
        { map: 'Woods', endedBy: 'matchOver', side: 'pmc', runId }
      ])
    })
  })

  it('drops a match that was abandoned before it started', () => {
    const text = [
      line(
        '19:00:00',
        'application',
        "TRACE-NetworkGameCreate profileStatus: 'Location: Woods, shortId: XYZ789'"
      ),
      line('19:00:30', 'application', 'Network game matching aborted')
    ].join('\n')
    expect(interpretEntries(parseLogText(text).entries, INITIAL_STATE)).toMatchObject({
      events: [],
      state: { raid: null }
    })
  })

  it('maps session modes', () => {
    expect([
      sessionMode('Pve'),
      sessionMode('Regular'),
      sessionMode('PvpSeason'),
      sessionMode('Arena')
    ]).toEqual(['pve', 'pvp', 'season', null])
  })
})

describe('locating the logs', () => {
  const deps = (
    registry: Record<string, string>,
    dirs: string[],
    files: Record<string, string> = {}
  ): LocateDeps => ({
    readRegistry: async (key, value) => registry[`${key}|${value}`] ?? null,
    isDir: async (path) => dirs.includes(path),
    readText: async (path) => files[path] ?? null
  })
  const uninstall =
    'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\EscapeFromTarkov'

  it('reads reg query output', () => {
    const out = `\r\n${uninstall}\r\n    InstallLocation    REG_SZ    D:\\Games\\EFT\r\n\r\n`
    expect(parseRegQuery(out, 'InstallLocation')).toBe('D:\\Games\\EFT')
    expect(parseRegQuery(out, 'Other')).toBeNull()
  })

  it('finds Logs under the launcher install, then under a Steam library', async () => {
    expect(
      await locateLogsDir(null, deps({ [`${uninstall}|InstallLocation`]: '/eft' }, [join('/eft', 'Logs')]))
    ).toBe(join('/eft', 'Logs'))
    const steam = deps(
      { 'HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam|InstallPath': '/steam' },
      [join('/lib2', 'steamapps', 'common', 'Escape from Tarkov', 'build', 'Logs')],
      {
        [join('/steam', 'steamapps', 'libraryfolders.vdf')]: '"0" { "path" "/steam" }\n"1" { "path" "/lib2" }'
      }
    )
    expect(await locateLogsDir(null, steam)).toBe(
      join('/lib2', 'steamapps', 'common', 'Escape from Tarkov', 'build', 'Logs')
    )
    expect(steamLibraries('"path"\t\t"D:\\\\SteamLibrary"')).toEqual(['D:\\SteamLibrary'])
  })

  it('prefers the folder chosen in Settings, and reports none when nothing exists', async () => {
    expect(await locateLogsDir('/mine', deps({}, ['/mine', join('/eft', 'Logs')]))).toBe('/mine')
    expect(await locateLogsDir('/gone', deps({}, []))).toBeNull()
    expect(await locateLogsDir(null, deps({}, []))).toBeNull()
  })

  it('remembers the folder it found, and searches again at most once a minute (since 1.65.0)', async () => {
    let reads = 0
    let dirs = [join('/eft', 'Logs')]
    let t = 0
    const counting: LocateDeps = {
      readRegistry: async (key, value) => {
        reads++
        return key === uninstall && value === 'InstallLocation' ? '/eft' : null
      },
      isDir: async (path) => dirs.includes(path),
      readText: async () => null
    }
    const locate = createLogsLocator(counting, () => t)
    expect(await locate(null)).toBe(join('/eft', 'Logs'))
    const searched = reads
    expect(await locate(null)).toBe(join('/eft', 'Logs'))
    expect(reads).toBe(searched)
    // Gone: searched again once, then not until a minute has passed.
    dirs = []
    t = 120_000
    expect(await locate(null)).toBeNull()
    const again = reads
    expect(again).toBeGreaterThan(searched)
    t += 5_000
    expect(await locate(null)).toBeNull()
    expect(reads).toBe(again)
    // A folder chosen in Settings is used as is.
    dirs = ['/mine']
    expect(await locate('/mine')).toBe('/mine')
  })

  it('lists session folders oldest first', async () => {
    const dir = await tempDir()
    for (const name of [
      'log_2026.09.20_9-05-00_1.0',
      'log_2026.09.20_18-00-00_1.0',
      'log_2026.01.02_10-00-00_1.0',
      'other'
    ])
      await mkdir(join(dir, name))
    expect(await listLogFolders(dir)).toEqual([
      'log_2026.01.02_10-00-00_1.0',
      'log_2026.09.20_9-05-00_1.0',
      'log_2026.09.20_18-00-00_1.0'
    ])
  })
})

describe('createLogWatcher', () => {
  async function setup() {
    const root = await tempDir()
    const logs = join(root, 'Logs')
    const old = join(logs, 'log_2026.09.19_10-00-00_1.0')
    const current = join(logs, 'log_2026.09.20_18-00-00_1.0')
    await mkdir(old, { recursive: true })
    await mkdir(current, { recursive: true })
    await writeFile(
      join(old, '2026.09.19_10-00-00_1.0 application.log'),
      line('10:00:00', 'application', 'Session mode: Regular')
    )
    await writeFile(
      join(old, '2026.09.19_10-00-00_1.0 notifications.log'),
      notification('10:05:00', chat(12, `${questDone} successMessageText t 0`))
    )
    await writeFile(join(current, '2026.09.20_18-00-00_1.0 application.log'), `${APPLICATION}\n`)
    await writeFile(join(current, '2026.09.20_18-00-00_1.0 notifications.log'), `${NOTIFICATIONS}\n`)
    await writeFile(join(current, '2026.09.20_18-00-00_1.0 traces.log'), line('18:00:00', 'x', 'ignored'))
    const batches: { events: LogEvent[]; reset: boolean }[] = []
    let dir: string | null = logs
    const watcher = createLogWatcher({
      stateFile: join(root, 'state.json'),
      locate: async () => dir,
      onEvents: (events, reset) => void batches.push({ events, reset })
    })
    return { root, logs, current, watcher, batches, setDir: (d: string | null) => (dir = d) }
  }
  const kinds = (events: LogEvent[]) =>
    events.map((e) =>
      e.kind === 'quest' ? `${e.mode}:${e.status}` : e.kind === 'raid' ? `raid:${e.raid.map}` : e.kind
    )

  it('reads every session folder on the first run, in order, each in its own game mode', async () => {
    const { watcher, batches } = await setup()
    await watcher.poll()
    expect(batches.map((b) => kinds(b.events))).toEqual([
      ['pvp:completed'],
      ['pve:started', 'pve:completed', 'fleaSold']
    ])
    expect(batches[0].reset).toBe(false)
    // The newest file may still be growing: its last entry (UserMatchOver) waits for the next poll.
    await watcher.poll()
    expect(kinds(batches[2].events)).toEqual(['raid:bigmap'])
    expect(watcher.status()).toMatchObject({
      state: 'watching',
      folders: 2,
      foldersRead: 2,
      events: { quests: 3, flea: 1, raids: 1 }
    })
  })

  it('takes events from both files in time order while they are still being written', async () => {
    const { current, watcher, batches } = await setup()
    // The raid's start is the last line of application.log, held back while the file may grow;
    // its end, later on, is already in notifications.log.
    await writeFile(
      join(current, '2026.09.20_18-00-00_1.0 application.log'),
      `${APPLICATION.split('\n').slice(0, 6).join('\n')}\n`
    )
    await appendFile(
      join(current, '2026.09.20_18-00-00_1.0 notifications.log'),
      `${notification('18:50:00', chat(10, `${questStarted} description t 0`))}\n`
    )
    await watcher.poll()
    expect(batches.flatMap((b) => kinds(b.events))).not.toContain('raid:bigmap')
    await watcher.poll()
    const raid = batches.flatMap((b) => b.events).find((e) => e.kind === 'raid')
    expect(raid?.kind === 'raid' && raid.raid.startedAt).toBe(Date.parse('2026-09-20T18:06:00.123+01:00'))
  })

  it('only reads what was added, and remembers where it was across restarts', async () => {
    const { root, current, watcher, batches } = await setup()
    await watcher.poll()
    await watcher.poll()
    const count = batches.length
    await watcher.poll()
    expect(batches).toHaveLength(count)
    await appendFile(
      join(current, '2026.09.20_18-00-00_1.0 notifications.log'),
      `${notification('18:50:00', chat(11, `${questStarted} failMessageText t 0`))}\n`
    )
    const restarted = createLogWatcher({
      stateFile: join(root, 'state.json'),
      locate: async () => join(root, 'Logs'),
      onEvents: (events, reset) => void batches.push({ events, reset })
    })
    await restarted.poll()
    await restarted.poll()
    expect(batches.slice(count).flatMap((b) => kinds(b.events))).toEqual(['pve:failed'])
    expect(JSON.parse(await readFile(join(root, 'state.json'), 'utf8')).done).toEqual([
      'log_2026.09.19_10-00-00_1.0'
    ])
  })

  it('reads events again when they couldn’t be taken, rather than losing them (since 1.65.0)', async () => {
    const { root, logs } = await setup()
    const batches: LogEvent[][] = []
    let fail = true
    const watcher = createLogWatcher({
      stateFile: join(root, 'state.json'),
      locate: async () => logs,
      onEvents: (events) => {
        if (fail) throw new Error('saving failed')
        batches.push(events)
      }
    })
    await watcher.poll()
    expect(watcher.status()).toMatchObject({ state: 'error', error: 'saving failed' })
    fail = false
    await watcher.poll()
    expect(batches.map(kinds)).toEqual([['pvp:completed'], ['pve:started', 'pve:completed', 'fleaSold']])
  })

  it('rescans from scratch and reports a missing folder', async () => {
    const { watcher, batches, setDir } = await setup()
    await watcher.poll()
    await watcher.poll()
    batches.length = 0
    await watcher.rescan()
    expect(batches[0].reset).toBe(true)
    expect(batches.flatMap((b) => kinds(b.events))).toContain('pvp:completed')
    setDir(null)
    await watcher.poll()
    expect(watcher.status().state).toBe('not-found')
  })

  it('reads another Logs folder from its start, clearing nothing the last one gave (since 1.74.1)', async () => {
    const { root, watcher, batches, setDir } = await setup()
    await watcher.poll()
    const empty = join(root, 'Empty')
    await mkdir(empty)
    setDir(empty)
    batches.length = 0
    await watcher.poll()
    expect(batches).toEqual([])
    setDir(join(root, 'Logs'))
    await watcher.poll()
    expect(batches.map((b) => b.reset)).toEqual([false, false])
    await rm(empty, { recursive: true })
  })

  it('saves what it read only when that changed (since 1.74.1)', async () => {
    const { root, watcher } = await setup()
    await watcher.poll()
    await watcher.poll()
    const state = join(root, 'state.json')
    await rm(state)
    await watcher.poll()
    await expect(readFile(state)).rejects.toThrow()
    await watcher.reread()
    expect(JSON.parse(await readFile(state, 'utf8')).done).toHaveLength(1)
  })

  it('brings back quests finished since a restored backup, and keeps older ones (since 1.74.1)', async () => {
    const { root, logs } = await setup()
    const player = createPlayerStore({ file: join(root, 'player.json') })
    const watcher = createLogWatcher({
      stateFile: join(root, 'state.json'),
      locate: async () => logs,
      onEvents: async (events, reset) => void (await player.applyEvents(events, reset))
    })
    await watcher.poll()
    await watcher.poll()
    const finished = await player.progress('pvp')
    const raids = (await player.history('pve')).raids
    expect(Object.keys(finished)).toHaveLength(1)
    // From logs the game has since deleted.
    const old = { status: 'completed', at: 1, source: 'log' }
    await player.replace({ version: 1, progress: { pvp: { old } } })
    await watcher.poll()
    expect(await player.progress('pvp')).toEqual({ old })
    await watcher.reread()
    await watcher.poll()
    expect(await player.progress('pvp')).toEqual({ old, ...finished })
    // The same raids once each, however often they're read.
    await watcher.reread()
    await watcher.poll()
    expect((await player.history('pve')).raids).toEqual(raids)
  })

  it('keeps raids newest first when older logs are read after newer ones (since 1.74.1)', async () => {
    const player = createPlayerStore({ file: join(await tempDir(), 'player.json') })
    const raid = (foundAt: number): LogEvent =>
      ({ kind: 'raid', mode: 'pve', raid: { raidId: `r${foundAt}`, foundAt } }) as LogEvent
    await player.applyEvents([raid(20), raid(30)], false)
    await player.applyEvents([raid(10)], false)
    expect((await player.history('pve')).raids.map((r) => r.foundAt)).toEqual([30, 20, 10])
  })

  it('polls on a timer once started', async () => {
    vi.useFakeTimers()
    try {
      const { watcher, batches } = await setup()
      watcher.start()
      await vi.waitFor(() => expect(batches.length).toBeGreaterThan(0))
      watcher.stop()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('a raid the game stopped logging in (since 1.70.0)', () => {
  it('ends when the game starts a new session, at the last entry of the old one', async () => {
    const root = await tempDir()
    const logs = join(root, 'Logs')
    const crashed = join(logs, 'log_2026.09.20_18-00-00_1.0')
    await mkdir(crashed, { recursive: true })
    // In raid when the game crashed: started, never reported over.
    const started = APPLICATION.split('\n').slice(0, 6).join('\n')
    await writeFile(
      join(crashed, '2026.09.20_18-00-00_1.0 application.log'),
      `${started}\n${line('18:30:00', 'application', 'last words')}\n`
    )
    const batches: LogEvent[][] = []
    const watcher = createLogWatcher({
      stateFile: join(root, 'state.json'),
      locate: async () => logs,
      onEvents: (events) => void batches.push(events)
    })
    await watcher.poll()
    // The game's newest log may still be written: nothing yet.
    expect(batches.flat().filter((e) => e.kind === 'raid')).toEqual([])
    const next = join(logs, 'log_2026.09.20_19-00-00_1.0')
    await mkdir(next, { recursive: true })
    await writeFile(
      join(next, '2026.09.20_19-00-00_1.0 application.log'),
      `${line('19:00:00', 'application', 'Session mode: Pve')}\n`
    )
    await watcher.poll()
    expect(batches.flat().filter((e) => e.kind === 'raid')).toMatchObject([
      {
        kind: 'raid',
        raid: { map: 'bigmap', endedBy: 'logsEnd', endedAt: Date.parse('2026-09-20T18:30:00.123+01:00') }
      }
    ])
  })
})
