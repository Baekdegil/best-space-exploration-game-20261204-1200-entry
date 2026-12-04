// Survey quests: the mission log that drives the route.
// One job: define the quests and say which are done from the game state.
export function makeQuests() {
  return [
    {
      id: 'first-light', title: 'First Light', reward: 150,
      desc: 'Scan any planet, moon or site in the Reach.',
      done: false,
      check: (s) => s.discoveries.length >= 1,
    },
    {
      id: 'cartographer', title: 'Cartographer', reward: 300,
      desc: 'Scan 4 different bodies.',
      done: false,
      check: (s) => s.discoveries.length >= 4,
    },
    {
      id: 'salvager', title: 'Salvager', reward: 300,
      desc: 'Dock the derelict ship The Hollow Choir and take its salvage.',
      done: false,
      check: (s) => s.flags.salvagedChoir === true,
    },
    {
      id: 'pale-signal', title: 'The Pale Signal', reward: 400,
      desc: 'Scan the anomaly broadcasting past Umbra.',
      done: false,
      check: (s) => s.flags.scannedAnomaly === true,
    },
    {
      id: 'full-hold', title: 'Full Hold', reward: 300,
      desc: 'Carry 60 units of cargo at once.',
      done: false,
      check: (s) => s.cargoTotal >= 60,
    },
    {
      id: 'homecoming', title: 'Homecoming', reward: 500,
      desc: 'Return to Meridian Anchorage carrying 100 units of cargo.',
      done: false,
      check: (s) => s.flags.homecoming === true,
    },
  ];
}

// Evaluate quests against the current state; returns newly completed quests.
export function updateQuests(quests, state) {
  const fresh = [];
  for (const q of quests) {
    if (!q.done && q.check(state)) {
      q.done = true;
      fresh.push(q);
    }
  }
  return fresh;
}

export function questsDone(quests) {
  return quests.filter((q) => q.done).length;
}
