import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { LogEvent } from '../src/main/logs/interpret'
import type { Quest } from '../src/shared/questTypes'
import { NO_REWARDS, normalizeQuestData } from '../src/main/quests/questData'
import { createPlayerStore, MAX_PINS } from '../src/main/quests/playerStore'
import {
  tickAll,
  applyQuestEvent,
  forFaction,
  levelRequirement,
  lockReasons,
  lockedTraders,
  markUpTo,
  neededItems,
  objectiveSummary,
  objectiveTarget,
  objectiveValue,
  pathScores,
  questMaps,
  setObjective,
  questStatus,
  questsBefore,
  requirementLabels,
  setQuestStatus,
  withoutLogEntries,
  type QuestProgress
} from '../src/shared/questProgress'
import { tempDir } from './helpers'
import { CUSTOMS, Q, RAW_QUEST_DATA, THERAPIST, WOODS } from './questFixtures'

const { quests, traders: traderList } = normalizeQuestData(RAW_QUEST_DATA, 'pvp', 0)
const traders = new Map(traderList.map((t) => [t.id, t]))
const byId = new Map(quests.map((q) => [q.id, q]))
const get = (id: string) => byId.get(id)!
const ctx = (playerLevel = 15, faction: string | null = null) => ({ playerLevel, faction })
const status = (id: string, progress: QuestProgress, level = 15) =>
  questStatus(get(id), progress, ctx(level), byId)
const done = (at = 1): QuestProgress[string] => ({ status: 'completed', at, source: 'log' })

describe('the quests before one', () => {
  it('names each with how it stands, and its objectives left until it’s done', () => {
    const debut = get(Q.debut)
    const first = debut.objectives.find((o) => !o.optional)!
    const active: QuestProgress = { [Q.debut]: { status: 'active', at: 1, source: 'log' } }
    const before = questsBefore(get(Q.checking), active, ctx(), byId, { [Q.debut]: { [first.id]: 1 } })
    expect(before.map((b) => [b.quest.name, b.status])).toEqual([[debut.name, 'active']])
    expect(before[0].left.every((l) => l.done < l.total)).toBe(true)
    // One done of the first objective: still left when it takes more, gone when one is all it takes.
    const firstLeft = before[0].left.find((l) => l.objective === first)
    if (objectiveTarget(first) > 1) expect(firstLeft?.done).toBe(1)
    else expect(firstLeft).toBeUndefined()
    const finished = questsBefore(get(Q.checking), { [Q.debut]: done() }, ctx(), byId, {})
    expect(finished).toEqual([{ quest: debut, status: 'completed', left: [] }])
    expect(questsBefore(debut, {}, ctx(), byId, {})).toEqual([])
  })
})

describe('quest status', () => {
  it('is available once level and prerequisites are met, else locked with reasons', () => {
    expect(status(Q.debut, {})).toBe('available')
    expect(status(Q.checking, {})).toBe('locked')
    expect(lockReasons(get(Q.checking), {}, ctx(1), byId)).toEqual(['Needs level 2', 'Needs Debut completed'])
    expect(status(Q.checking, { [Q.debut]: done() })).toBe('available')
  })

  it('accepts a prerequisite that only has to be started, or failed', () => {
    const started: QuestProgress = {
      [Q.debut]: done(),
      [Q.checking]: { status: 'active', at: 2, source: 'log' }
    }
    expect(status(Q.shootout, started)).toBe('available')
    expect(status(Q.shootout, started, 5)).toBe('locked')
    expect(status(Q.firstAid, { [Q.debut]: done() })).toBe('locked')
    expect(status(Q.firstAid, { [Q.debut]: { status: 'failed', at: 1, source: 'log' } })).toBe('available')
  })

  it('reports what the player did with it, whatever the prerequisites', () => {
    expect(status(Q.kappaOnly, { [Q.kappaOnly]: { status: 'active', at: 1, source: 'manual' } }, 1)).toBe(
      'active'
    )
  })

  it('filters by faction', () => {
    expect(forFaction(get(Q.usecOnly), 'BEAR')).toBe(false)
    expect(forFaction(get(Q.usecOnly), 'USEC')).toBe(true)
    expect(forFaction(get(Q.usecOnly), null)).toBe(true)
    expect(forFaction(get(Q.debut), 'BEAR')).toBe(true)
  })
})

describe('level requirements', () => {
  it('tells a quest’s own level from one tarkov.dev inherits from loyalty levels or earlier quests', () => {
    // Checking needs level 2 itself; Debut before it only needs level 1.
    expect(levelRequirement(get(Q.checking), byId, traders)).toEqual({
      own: true,
      gate: { kind: 'quest', questId: Q.debut }
    })
    // Aid Stations' level 5 is what Therapist LL2 needs.
    expect(levelRequirement(get(Q.aidStations), byId, traders)).toEqual({
      own: false,
      gate: { kind: 'loyalty', traderId: THERAPIST, level: 2 }
    })
    // Shootout Picnic's 10 is above Checking's 2 and the Therapist LL2 (level 5) Checking asks for.
    expect(levelRequirement(get(Q.shootout), byId, traders).own).toBe(true)
    expect(levelRequirement({ ...get(Q.shootout), minPlayerLevel: 5 }, byId, traders)).toEqual({
      own: false,
      gate: { kind: 'quest', questId: Q.checking }
    })
  })

  it('labels what the game asks for: its own level, loyalty levels and reputation', () => {
    expect(requirementLabels(get(Q.checking), byId, traders)).toEqual(['Level 2'])
    expect(requirementLabels(get(Q.aidStations), byId, traders)).toEqual(['Therapist LL2', 'Prapor rep ≤ -1'])
    expect(requirementLabels(get(Q.debut), byId, traders)).toEqual([])
  })

  it('names the loyalty level as the reason a quest is locked', () => {
    const at = (playerLevel: number) =>
      lockReasons(get(Q.aidStations), {}, { ...ctx(playerLevel), traders }, byId)
    expect(at(3)).toEqual(['Needs Therapist LL2 (from level 5)'])
    expect(at(5)).toEqual([])
    expect(lockReasons(get(Q.checking), {}, { ...ctx(1), traders }, byId)).toEqual([
      'Needs level 2',
      'Needs Debut completed'
    ])
  })
})

describe('recording progress', () => {
  it('keeps the newest of log events and manual changes', () => {
    let p: QuestProgress = {}
    p = applyQuestEvent(p, Q.debut, 'active', 100)
    p = applyQuestEvent(p, Q.debut, 'completed', 200)
    expect(p[Q.debut]).toEqual({ status: 'completed', at: 200, source: 'log' })
    // A click at 300 beats an older event read later (say, while scanning old logs).
    p = setQuestStatus(p, Q.debut, 'active', 300)
    expect(applyQuestEvent(p, Q.debut, 'completed', 250)).toBe(p)
    // A newer event (the quest restarted and was finished again) beats the click.
    expect(applyQuestEvent(p, Q.debut, 'completed', 400)[Q.debut].source).toBe('log')
    expect(setQuestStatus(p, Q.debut, null, 500)).toEqual({})
  })

  it('marks a quest and everything before it done, failing what had to fail', () => {
    const p = markUpTo({ [Q.checking]: { status: 'active', at: 5, source: 'log' } }, Q.shootout, byId, 99)
    expect(p).toEqual({
      [Q.shootout]: { status: 'completed', at: 99, source: 'manual' },
      [Q.checking]: { status: 'completed', at: 99, source: 'manual' },
      [Q.debut]: { status: 'completed', at: 99, source: 'manual' }
    })
    expect(markUpTo({}, Q.firstAid, byId, 1)[Q.debut].status).toBe('failed')
    // Already-recorded outcomes stay as they are.
    expect(markUpTo({ [Q.debut]: done(7) }, Q.checking, byId, 99)[Q.debut]).toEqual(done(7))
  })

  it('drops log entries before a full rescan, keeping manual ones', () => {
    const p: QuestProgress = { a: done(), b: { status: 'failed', at: 2, source: 'manual' } }
    expect(withoutLogEntries(p)).toEqual({ b: p.b })
  })
})

describe('neededItems', () => {
  it('adds up single-item hand-overs and lists "any of" objectives separately', () => {
    const { items, anyOf } = neededItems([get(Q.debut), get(Q.shootout)])
    expect(items).toEqual([
      {
        itemId: '5448be9a4bdc2dfd2f8b456a',
        count: 2,
        foundInRaid: true,
        quests: [{ questId: Q.debut, name: 'Debut', count: 2 }]
      }
    ])
    expect(anyOf.map((a) => a.objective.id)).toEqual(['o-shootout-give'])
  })

  it('leaves out what has been handed over already', () => {
    const progress = setObjective(
      setObjective({}, Q.debut, 'o-debut-give', 1),
      Q.shootout,
      'o-shootout-give',
      2
    )
    const { items, anyOf } = neededItems([get(Q.debut), get(Q.shootout)], progress)
    expect(items.map((i) => [i.itemId, i.count, i.quests[0].count])).toEqual([
      ['5448be9a4bdc2dfd2f8b456a', 1, 1]
    ])
    expect(anyOf.map((a) => a.count)).toEqual([(get(Q.shootout).objectives.at(-1)!.count ?? 1) - 2])
    // All handed over: nothing left.
    expect(neededItems([get(Q.debut)], setObjective({}, Q.debut, 'o-debut-give', 2)).items).toEqual([])
  })

  it('collects the maps a quest involves', () => {
    expect([...questMaps(get(Q.checking))]).toEqual([CUSTOMS])
    expect([...questMaps(get(Q.shootout))]).toEqual([WOODS])
  })
})

describe('objective progress', () => {
  const debut = get(Q.debut)
  const give = debut.objectives.find((o) => o.id === 'o-debut-give')!

  it('counts towards an objective’s target, one for a one-off', () => {
    expect(objectiveTarget(give)).toBe(2)
    expect(objectiveTarget({ count: null })).toBe(1)
    let progress = setObjective({}, Q.debut, give.id, 1)
    expect(objectiveValue(give, Q.debut, progress)).toBe(1)
    progress = setObjective(progress, Q.debut, give.id, 9)
    // Never more than it takes; every objective of a completed quest is done.
    expect(objectiveValue(give, Q.debut, progress)).toBe(2)
    expect(objectiveValue(give, Q.checking, progress)).toBe(0)
    expect(objectiveValue(give, Q.checking, {}, true)).toBe(2)
  })

  it('clears an objective set back to 0, and a quest with none left', () => {
    const progress = setObjective(setObjective({}, Q.debut, give.id, 1), Q.debut, give.id, 0)
    expect(progress).toEqual({})
  })

  it('sums up the required objectives done', () => {
    const progress = setObjective({}, Q.debut, give.id, 2)
    const required = debut.objectives.filter((o) => !o.optional).length
    expect(objectiveSummary(debut, progress)).toEqual({ done: 1, total: required })
    expect(objectiveSummary(debut, {}, true)).toEqual({ done: required, total: required })
  })
})

describe('createPlayerStore', () => {
  const quest = (
    mode: 'pvp' | 'pve',
    questId: string,
    status: 'started' | 'completed',
    t: number
  ): LogEvent => ({
    kind: 'quest',
    mode,
    questId,
    status,
    t
  })

  it('keeps log events applied while the window loads the file at the same time (since 1.65.0)', async () => {
    const file = join(await tempDir(), 'player.json')
    const store = createPlayerStore({ file, now: () => 1_000 })
    // At startup the log watcher and the window both read the file before either has it.
    const [applied] = await Promise.all([
      store.applyEvents([quest('pvp', Q.debut, 'started', 10)], false),
      store.progress('pvp')
    ])
    expect(applied.changed).toEqual(new Set(['pvp']))
    expect((await store.progress('pvp'))[Q.debut]?.status).toBe('active')
    expect((await createPlayerStore({ file }).progress('pvp'))[Q.debut]?.status).toBe('active')
  })

  it('keeps a raid or flea sale read twice once (since 1.65.0)', async () => {
    const store = createPlayerStore({ file: join(await tempDir(), 'player.json') })
    const raid: LogEvent = {
      kind: 'raid',
      mode: 'pvp',
      raid: {
        map: 'bigmap',
        raidId: 'A',
        side: 'pmc',
        online: true,
        queueSeconds: 1,
        loadSeconds: 2,
        foundAt: 40,
        startedAt: 41,
        endedAt: 50
      }
    }
    const sold: LogEvent = {
      kind: 'fleaSold',
      t: 30,
      mode: 'pvp',
      itemId: 'x',
      count: 1,
      buyer: 'B',
      payment: { currency: 'RUB', amount: 5 }
    }
    await store.applyEvents([raid, sold], false)
    await store.applyEvents([raid, sold], false)
    const history = await store.history('pvp')
    expect([history.raids.length, history.flea.length]).toEqual([1, 1])
  })

  it('applies log events per game mode and keeps raids and flea sales newest first', async () => {
    const file = join(await tempDir(), 'player.json')
    const store = createPlayerStore({ file, now: () => 1_000 })
    const { changed, completed } = await store.applyEvents(
      [
        quest('pve', Q.debut, 'started', 10),
        quest('pve', Q.debut, 'completed', 20),
        {
          kind: 'fleaSold',
          t: 30,
          mode: 'pvp',
          itemId: 'x',
          count: 1,
          buyer: 'B',
          payment: { currency: 'RUB', amount: 5 }
        },
        {
          kind: 'raid',
          mode: 'pvp',
          raid: {
            map: 'bigmap',
            raidId: 'A',
            side: 'pmc',
            online: true,
            queueSeconds: 1,
            loadSeconds: 2,
            foundAt: 40,
            startedAt: 41,
            endedAt: 50
          }
        },
        {
          kind: 'raid',
          mode: 'pvp',
          raid: {
            map: 'Woods',
            raidId: 'B',
            side: 'scav',
            online: true,
            queueSeconds: 1,
            loadSeconds: 2,
            foundAt: 60,
            startedAt: 61,
            endedAt: 70
          }
        }
      ],
      false
    )
    expect([...changed].sort()).toEqual(['pve', 'pvp'])
    expect(completed).toEqual([{ mode: 'pve', questId: Q.debut, at: 20 }])
    expect(await store.progress('pve')).toEqual({ [Q.debut]: { status: 'completed', at: 20, source: 'log' } })
    expect(await store.progress('pvp')).toEqual({})
    const history = await store.history('pvp')
    expect(history.raids.map((r) => r.raidId)).toEqual(['B', 'A'])
    expect(history.flea).toEqual([
      { kind: 'sold', t: 30, itemId: 'x', count: 1, buyer: 'B', payment: { currency: 'RUB', amount: 5 } }
    ])

    // Saved: a new store sees the same.
    const reopened = createPlayerStore({ file })
    expect((await reopened.history('pvp')).raids).toHaveLength(2)
  })

  it('takes manual changes, and a rescan keeps only those', async () => {
    const store = createPlayerStore({ file: join(await tempDir(), 'player.json'), now: () => 500 })
    await store.applyEvents([quest('pvp', Q.checking, 'started', 10)], false)
    await store.markUpTo('pvp', Q.checking, quests)
    await store.setStatus('pvp', Q.kappaOnly, 'active')
    const { changed, completed } = await store.applyEvents([], true)
    expect(changed.size).toBe(3)
    expect(completed).toEqual([])
    expect(Object.keys(await store.progress('pvp')).sort()).toEqual([Q.checking, Q.debut, Q.kappaOnly].sort())
    await store.setStatus('pvp', Q.kappaOnly, null)
    expect(await store.progress('pvp')).not.toHaveProperty(Q.kappaOnly)
  })

  it('keeps objective progress per game mode', async () => {
    const file = join(await tempDir(), 'player.json')
    const store = createPlayerStore({ file })
    await store.setObjective('pvp', Q.debut, 'o-debut-give', 1)
    await store.setObjective('pve', Q.debut, 'o-debut-give', 2)
    await store.setObjective('pvp', 'story-the-ticket', 'escape-ground-zero', 1)
    const reopened = createPlayerStore({ file })
    expect(await reopened.objectives('pvp')).toEqual({
      [Q.debut]: { 'o-debut-give': 1 },
      'story-the-ticket': { 'escape-ground-zero': 1 }
    })
    expect(await reopened.objectives('pve')).toEqual({ [Q.debut]: { 'o-debut-give': 2 } })
    expect(await reopened.objectives('season')).toEqual({})
  })

  it('keeps the player’s pins on story steps, the same in every mode, and loads files from before them', async () => {
    const file = join(await tempDir(), 'player.json')
    await writeFile(file, JSON.stringify({ version: 1, progress: {}, history: {} }))
    const store = createPlayerStore({ file })
    expect(await store.pins()).toEqual({})
    const pin = { map: 'customs-id', position: { x: 1, y: 2, z: 3 } }
    await store.setPin('story-the-ticket', 'escape-ground-zero', pin)
    await store.setPin('story-the-ticket', 'talk-to-skier', { ...pin, map: 'woods-id' })
    expect(await createPlayerStore({ file }).pins()).toEqual({
      'story-the-ticket': { 'escape-ground-zero': pin, 'talk-to-skier': { ...pin, map: 'woods-id' } }
    })
    await store.setPin('story-the-ticket', 'escape-ground-zero', null)
    await store.setPin('story-the-ticket', 'talk-to-skier', null)
    expect(await createPlayerStore({ file }).pins()).toEqual({})
  })

  it('stops taking new pins at the limit, but still moves the ones there', async () => {
    const file = join(await tempDir(), 'player.json')
    const pin = { map: 'customs-id', position: { x: 0, y: 0, z: 0 } }
    const full = Object.fromEntries(Array.from({ length: MAX_PINS }, (_, i) => [`step-${i}`, pin]))
    await writeFile(
      file,
      JSON.stringify({ version: 1, progress: {}, history: {}, pins: { 'story-the-ticket': full } })
    )
    const store = createPlayerStore({ file })
    await expect(store.setPin('story-the-ticket', 'one-more', pin)).rejects.toThrow('Too many pins')
    await store.setPin('story-the-ticket', 'step-0', { ...pin, map: 'woods-id' })
    expect((await store.pins())['story-the-ticket']['step-0'].map).toBe('woods-id')
  })
})

describe('story chapters saved under a made-up id (since 1.74.1)', () => {
  it('moves their ticks, status, pins and stars to the game’s id, keeping the furthest of both', async () => {
    const file = join(await tempDir(), 'player.json')
    const tour = '68cbd33676fe74b1e80bfd91'
    const pin = { map: 'customs-id', position: { x: 0, y: 0, z: 0 } }
    await writeFile(
      file,
      JSON.stringify({
        version: 1,
        progress: {
          pve: {
            [tour]: { status: 'completed', at: 9, source: 'manual' },
            'story-tour': { status: 'active', at: 5, source: 'manual' },
            'story-batya': { status: 'active', at: 5, source: 'manual' }
          }
        },
        objectives: { pve: { [tour]: { a: 1, b: 3 }, 'story-tour': { b: 2, c: 1 } } },
        pins: { 'story-tour': { c: pin }, [tour]: { a: pin } },
        favourites: { pve: { items: [], upgrades: [], quests: ['story-tour', tour] } }
      })
    )
    const store = createPlayerStore({ file })
    expect(await store.progress('pve')).toEqual({
      [tour]: { status: 'completed', at: 9, source: 'manual' },
      '68da36cf7cff54fc6109874a': { status: 'active', at: 5, source: 'manual' }
    })
    expect(await store.objectives('pve')).toEqual({ [tour]: { a: 1, b: 3, c: 1 } })
    expect(await store.pins()).toEqual({ [tour]: { a: pin, c: pin } })
    expect((await store.favourites('pve')).quests).toEqual([tour])
    expect(await store.progress('pvp')).toEqual({})
  })
})

describe('ticking off a pin’s objectives in one go', () => {
  it('takes each one not done to its target, remembering the player’s own ticks', () => {
    const objectives = [
      { id: 'kill', count: 5 },
      { id: 'visit', count: null },
      { id: 'done', count: 1 },
      { id: 'detected', count: 3 }
    ]
    const ticked = { q: { kill: 2, done: 1 } }
    // The app worked out "detected" by itself.
    const done = { q: { kill: 2, done: 1, detected: 3 } }
    expect(tickAll(objectives, 'q', ticked, done)).toEqual([
      { objectiveId: 'kill', value: 5, previous: 2 },
      { objectiveId: 'visit', value: 1, previous: 0 }
    ])
    expect(tickAll(objectives.slice(0, 1), 'other', undefined)).toEqual([
      { objectiveId: 'kill', value: 5, previous: 0 }
    ])
  })
})

describe('lockedTraders (since 1.66.0)', () => {
  const rewards = (traderUnlocks: string[]) => ({ ...NO_REWARDS, traderUnlocks })
  const quests = [
    { id: 'intro', name: 'Introduction', rewards: rewards(['jaeger']) },
    { id: 'other', name: 'Another way in', rewards: rewards(['jaeger']) },
    { id: 'ref', name: 'Shooting Cans', rewards: rewards(['ref']) },
    { id: 'plain', name: 'Debut', rewards: rewards([]) }
  ]

  it('locks a trader a quest unlocks until one of those quests is completed', () => {
    expect(lockedTraders(quests, {})).toEqual(
      new Map([
        ['jaeger', ['Introduction', 'Another way in']],
        ['ref', ['Shooting Cans']]
      ])
    )
    const done: QuestProgress = {
      other: { status: 'completed', at: 1, source: 'manual' },
      ref: { status: 'active', at: 1, source: 'log' }
    }
    expect([...lockedTraders(quests, done).keys()]).toEqual(['ref'])
  })

  it('goes by what the player says over their quests (since 1.71.0)', () => {
    const done: QuestProgress = { intro: { status: 'completed', at: 1, source: 'manual' } }
    expect([...lockedTraders(quests, {}, { jaeger: true }).keys()]).toEqual(['ref'])
    expect([...lockedTraders(quests, done, { jaeger: false }).keys()]).toEqual(['jaeger', 'ref'])
    expect([...lockedTraders(quests, done, { ref: true }).keys()]).toEqual([])
  })
})

describe('pathScores (since 1.66.0)', () => {
  const q = (id: string, requires: string[], extra: Partial<Quest> = {}): Quest =>
    ({
      id,
      name: id,
      traderId: 'prapor',
      minPlayerLevel: 1,
      requires: requires.map((questId) => ({ questId, status: ['complete'] })),
      kappaRequired: true,
      lightkeeperRequired: false,
      ...extra
    }) as Quest
  // a → b → c (and d), a → e (not Kappa); f stands alone; g waits on level 30.
  const rows = [
    { quest: q('a', []), status: 'available' as const },
    { quest: q('b', ['a']), status: 'locked' as const },
    { quest: q('c', ['b']), status: 'locked' as const },
    { quest: q('d', ['b']), status: 'locked' as const },
    { quest: q('e', ['a'], { kappaRequired: false }), status: 'locked' as const },
    { quest: q('f', []), status: 'active' as const },
    { quest: q('g', [], { minPlayerLevel: 30 }), status: 'locked' as const },
    { quest: q('done', []), status: 'completed' as const }
  ]

  it('ranks what can be done by how many Kappa quests left it is or leads to', () => {
    const scores = pathScores(rows, 'kappa')
    expect(scores).toMatchObject({ done: 1, left: 6, levelOnly: 1 })
    expect(scores.rows.map((r) => [r.quest.id, r.unlocks])).toEqual([
      ['a', 4],
      ['f', 1],
      ['g', 1]
    ])
  })

  it('says how many of the target quests left a missing key holds up (since 1.71.0)', () => {
    const scores = pathScores(rows, 'kappa', (q) => q.id === 'c' || q.id === 'done')
    // Still counted as left; "done" is completed, so it isn't held up.
    expect(scores).toMatchObject({ left: 6, blocked: 1 })
  })

  it('counts Lightkeeper quests instead when asked, leaving out quests that lead to none', () => {
    const lk = rows.map((r) =>
      r.quest.id === 'c' ? { ...r, quest: { ...r.quest, lightkeeperRequired: true } } : r
    )
    const scores = pathScores(lk, 'lightkeeper')
    expect(scores).toMatchObject({ done: 0, left: 1 })
    expect(scores.rows.map((r) => [r.quest.id, r.unlocks])).toEqual([['a', 1]])
  })
})
