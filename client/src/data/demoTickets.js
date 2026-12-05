// Demo master tickets spread across several Indian cities, used to seed the
// in-memory store so the dispatch dashboard has something to show on first run.
// Mirror of server/src/data/demoTickets.js, used when the backend is unreachable.
const HOUR = 3600000;

const DEMO_TICKETS = [
  { n: 101, city: 'New Delhi', title: 'Overflowing bins at Inner Circle', cat: 'overflowing_bin', at: [77.2167, 28.6315], addr: 'Inner Circle, Connaught Place, New Delhi', count: 14, vsi: 8.4, pui: 24.2, status: 'unassigned', ago: 5 },
  { n: 102, city: 'New Delhi', title: 'Dumped e-waste behind market', cat: 'hazardous_e-waste', at: [77.2436, 28.5677], addr: 'Central Market, Lajpat Nagar, New Delhi', count: 9, vsi: 9.1, pui: 28.7, status: 'unassigned', ago: 2 },
  { n: 103, city: 'Mumbai', title: 'Construction rubble on footpath', cat: 'construction_debris', at: [72.8424, 19.0176], addr: 'Station Road, Dadar West, Mumbai', count: 6, vsi: 6.8, pui: 15.3, status: 'in_progress', crew: 'G-North Ward Crew 2', ago: 12 },
  { n: 104, city: 'Mumbai', title: 'Deep pothole on main road', cat: 'pothole', at: [72.8826, 19.1136], addr: 'Marol Maroshi Road, Andheri East, Mumbai', count: 11, vsi: 7.9, pui: 22.6, status: 'unassigned', ago: 7 },
  { n: 105, city: 'Bengaluru', title: 'Garbage pile near bus stop', cat: 'overflowing_bin', at: [77.6387, 12.9784], addr: '100 Feet Road, Indiranagar, Bengaluru', count: 5, vsi: 7.2, pui: 16.8, status: 'unassigned', ago: 9 },
  { n: 106, city: 'Pune', title: 'Plastic litter along the road', cat: 'litter_plastic', at: [73.841, 18.5236], addr: 'FC Road, Shivajinagar, Pune', count: 3, vsi: 5.1, pui: 9.4, status: 'unassigned', ago: 20 },
  { n: 107, city: 'Chandigarh', title: 'Vehicles blocking pedestrian path', cat: 'illegal_parking', at: [76.7794, 30.7398], addr: 'Sector 17 Plaza, Chandigarh', count: 4, vsi: 4.8, pui: 9.9, status: 'in_progress', crew: 'Sector 17 Traffic Unit', ago: 16 },
  { n: 108, city: 'Kolkata', title: 'Overflowing community bin', cat: 'overflowing_bin', at: [88.3657, 22.519], addr: 'Gariahat Market, Ballygunge, Kolkata', count: 8, vsi: 8.0, pui: 21.4, status: 'unassigned', ago: 4 },
  { n: 109, city: 'Hyderabad', title: 'Debris left after metro work', cat: 'construction_debris', at: [78.4483, 17.4375], addr: 'Ameerpet Metro Station, Hyderabad', count: 2, vsi: 4.5, pui: 7.6, status: 'resolved', ago: 30 },
  { n: 110, city: 'Chennai', title: 'Litter on busy shopping street', cat: 'litter_plastic', at: [80.2307, 13.0405], addr: 'Ranganathan Street, T. Nagar, Chennai', count: 7, vsi: 6.9, pui: 18.1, status: 'unassigned', ago: 6 },
];

const buildDemoTickets = (now = Date.now()) =>
  DEMO_TICKETS.map((t) => ({
    _id: `tkt_${t.n}`,
    ticketNumber: `TKT-${t.n}`,
    title: t.title,
    city: t.city,
    primaryCategory: t.cat,
    centroidLocation: { type: 'Point', coordinates: t.at, address: t.addr },
    complaintIds: [],
    incidentCount: t.count,
    averageVsi: t.vsi,
    overallPui: t.pui,
    status: t.status,
    ...(t.crew ? { assignedCrew: { crewId: `CREW-${t.n}`, crewName: t.crew, assignedAt: new Date(now - HOUR) } } : {}),
    ...(t.status === 'resolved' ? { resolutionProof: { resolvedAt: new Date(now - HOUR * 3), notes: 'Cleared by ward team' } } : {}),
    createdAt: new Date(now - HOUR * t.ago),
  }));

export { buildDemoTickets };
