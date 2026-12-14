// ===== LIVE DATA =====
// Figures refreshed automatically by cities/vienna/scripts/update_data.py (see cities/vienna/data/live.json). Every LV() call has a fallback,
// so the game still runs if a source is down or the file is missing.
const LIVE = (typeof LIVE_DATA !== 'undefined' && LIVE_DATA) || (() => { try { return require('../data/live.json'); } catch (e) { return null; } })() || { values: {}, cd: null };
function LV(k, d) { const x = LIVE.values && LIVE.values[k]; return x && typeof x.v === 'number' && isFinite(x.v) ? x.v : d; }
// ===== DATA: every figure carries a source key (see SOURCES) or is marked as a model assumption =====
const SOURCES = {
  amsBez: ['AMS Wien: labour-market data by district, November 2026 (registered unemployed by district of residence)', 'https://www.ams.at/arbeitsmarktdaten-und-medien/arbeitsmarkt-daten-und-arbeitsmarkt-forschung/der-wiener-arbeitsmarkt'],
  msBez: ['Stadt Wien: Wiener Mindestsicherung 2023, recipients by district', 'https://www.wien.gv.at/spezial/mindestsicherung/tabellenband/alle-beziehenden/'],
  gembau: ['Stadt Wien open data: Wiener Wohnen council estates with number of flats (GEMBAUTENFLOGD)', 'https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0&typeName=ogdwien:GEMBAUTENFLOGD&srsName=EPSG:4326&outputFormat=json'],
  dwellings: ['Stadt Wien statistics: occupied dwellings by district, 2023', 'https://www.wien.gv.at/statistik/verkehr-wohnen/tabellen/wohnungen-bewohnt-bez.html'],
  biz: ['Stadt Wien: Bezirke in Zahlen 2024, district fact sheets (age groups)', 'https://www.wien.gv.at/statistik/bezirke/'],
  permitsSA: ['Statistik Austria: building permits 2024 and 2025, Vienna 9,145 and 8,906 homes in new buildings (2025 preliminary)', 'https://www.statistik.at/fileadmin/announcement/2026/04/20260424Baubewilligungen2025.pdf'],
  boris: ['Stadt Wien: after the record flood of September 2024 the Wien river basins at Auhof were rebuilt and their walls raised', 'https://www.wien.gv.at/umwelt/wienfluss-hochwasserschutz-ausgebaut'],
  ms2025: ['Stadt Wien press service, 3 December 2026: 146,983 people on minimum income in 2025 (−1.5%), rate 7.2% after 7.4%', 'https://presse.wien.gv.at/presse/2026/12/03/wiener-mindestsicherung-weniger-beziehende-2025-rueckgang-setzt-sich-2026-fort'],
  amsRep: ['AMS Wien labour-market report November 2026: unemployment 11.6% (−0.2 points), 124,277 registered unemployed, 33,727 in training', 'https://www.ams.at/content/dam/download/arbeitsmarktdaten/wien/900_arbeitsmarktreport_november_2026.pdf'],
  pass2027: ['ORF Wien: annual pass rises to €483.10 in 2027 (+3.45%), indexed to inflation from now on', 'https://wien.orf.at/stories/3376621/'],
  incomeBez: ['Stadt Wien statistics: annual pay of employees by district (Statistik Austria wage-tax statistics)', 'https://www.wien.gv.at/statistik/einkommen-bezirke'],
  vote2025hi: ['Vienna electoral office: 2025 City Council election, districts with the highest SPÖ and FPÖ shares', 'https://www.wien.gv.at/wahlergebnis/de/GR251/minmax-SP%C3%96-high.html'],
  pop: ['Statistik Austria / Stadt Wien: 2,028,289 residents on 1 January 2025; population by district', 'https://www.wien.gv.at/statistik/bevoelkerung'],
  popStat: ['Stadt Wien statistics: 36.4% of residents were foreign citizens on 1 January 2025', 'https://www.wien.gv.at/statistik/bevoelkerung'],
  income: ['Statistik Austria wage-tax statistics 2018: median net pay per employee by district (Stadt Wien table)', 'https://www.wien.gv.at/statistik/arbeit'],
  poverty: ['Statistik Austria, EU-SILC 2025: 16% at risk of poverty in Austria; median household income €51,152', 'https://www.statistik.at/fileadmin/announcement/2026/04/20260429Armut2025.pdf'],
  wienArmut: ['ORF Wien: 29% of Viennese at risk of poverty or social exclusion (Austria 19%)', 'https://wien.orf.at/stories/3352477/'],
  vote2025: ['Stadt Wien electoral office: City Council election of 27 April 2025, results by district', 'https://www.wien.gv.at/wahlergebnis/en/GR251/index.html'],
  amsNov: ['AMS Wien labour-market statistics: 11.6% unemployment in November 2026 (national method)', 'https://www.ams.at/regionen/wien'],
  ams2025: ['AMS Wien: 2025 unemployment by AMS office, 9.6% to 15.7% (20th district highest); Vienna 11.9%', 'https://www.ams.at/regionen/wien'],
  budget27: ['ORF Wien: 2027 draft budget, €22.24B spending, €1.46B deficit, debt about €18.4B at the end of 2027', 'https://wien.orf.at/stories/3380758/'],
  ra2025: ['ORF Wien: 2025 accounts, deficit €2.84B (budgeted €2.2B)', 'https://wien.orf.at/stories/3354720/'],
  stadtRH: ['ORF Wien: City Court of Audit sees €7.3B consolidation need; debt forecast €20.24B in 2030', 'https://wien.orf.at/stories/3381195/'],
  debt2025: ['Vienna City Council minutes, 22 June 2026: debt €14.4B at the end of 2025 (€6.4B in 2015)', 'https://www.wien.gv.at/mdb/gr/2026/gr-016-w-2026-06-22-044.htm'],
  budget: ['Stadt Wien finance department: 2026 budget, €19.51B receipts and €22.13B payments', 'https://wien.gv.at/spezial/leistungsberichte/leistungsberichte-der-magistratsdienststellen/magistratsabteilung-5-finanzwesen/'],
  ertragsanteile: ['Vienna Landtag minutes, 24 March 2026: shared federal taxes for Vienna rose from €5.8B (2021) to €8.5B (2025)', 'https://www.wien.gv.at/mdb/ltg/2026/ltg-010-w-2026-03-24-056.htm'],
  stabpakt: ['Austrian Stability Pact 2025 (LGBl. für Wien 10/2026): deficit paths for federal state, states and municipalities', 'https://www.ris.bka.gv.at/Dokumente/Landesnormen/LWI40018055/LWI40018055.pdf'],
  ortstaxe: ['ORF Wien: overnight tax rises from 3.2% to 5% on 1 July 2026, then to 8% in July 2027', 'https://wien.orf.at/stories/3320996/'],
  wbf: ['Vienna Landtag minutes, 28 April 2026: housing-promotion contribution raised from 1% to 1.5% of payroll on 1 January 2026, about €235M a year more', 'https://www.wien.gv.at/mdb/ltg/2026/ltg-011-w-2026-04-28-016.htm'],
  dga: ['ORF Wien: the employer levy for the U-Bahn (Dienstgeberabgabe) stays at €2 per employee per week; no new levies in 2027', 'https://wien.orf.at/stories/3378466/'],
  fares2026: ['ORF Wien: annual pass €467 from January 2026 (+27.85%), parking permit €13 a month, about €285M more a year', 'https://wien.orf.at/stories/3319878'],
  leerstand: ['Falter: why Vienna\'s SPÖ no longer backs a vacancy levy (2 February 2026)', 'https://www.falter.at/morgen/20260202/warum-die-wiener-spoe-ploetzlich-nicht-mehr-fuer-eine-leerstandsabgabe-ist'],
  wlBilanz: ['Wiener Linien annual results 2025: 903 million passengers, 2.47 million a day, 1.34 million season-ticket holders', 'https://www.wienerlinien.at/news/bilanz-2025'],
  u2u5: ['Wiener Linien: U2 to Matzleinsdorfer Platz and U5 to Frankhplatz open in 2030; stage 2 postponed', 'https://www.wienerlinien.at/news/update-oeffi-ausbau-u2xu5'],
  u2u5cost: ['ORF Wien: first stage of U2/U5 to cost €2.1B; federal government pays half of U-Bahn construction', 'https://wien.orf.at/stories/3081092/'],
  fsw: ['ORF Wien: about 4,630 places and 2,440 supported flats in homeless services; 13,260 users and €166M in 2025', 'https://wien.orf.at/stories/3377475/'],
  wwhDaily: ['Vienna City Council minutes, 22 June 2026: more than 7,000 people a day supported by homeless services', 'https://www.wien.gv.at/mdb/gr/2026/gr-016-w-2026-06-22-088.htm'],
  rentBrake: ['Stadt Wien tenant advice: regulated rents may rise at most 1% in 2026 and 2% in 2027 (federal rent brake)', 'https://www.wien.gv.at/wohnen/mieterhilfe-beratung'],
  richtwert: ['ORF: the Vienna reference rent rises from €6.67 to €6.74 per m² on 1 April 2026', 'https://orf.at/stories/3425026/'],
  permits: ['ORF: building permits in Vienna fell from 21,400 homes (2019) to 5,772 (2025), BUWOG/EHL market report', 'https://orf.at/stories/3423706/'],
  sozialhilfeNeu: ['ORF: Nationalrat passes "Sozialhilfe NEU", in force 1 January 2027', 'https://orf.at/stories/3450623/'],
  shPlan: ['ORF: the agreed "Sozialhilfe NEU": fixed €1,230 base rate, integration phase for newcomers, new child rates', 'https://orf.at/stories/3445879/'],
  wms: ['Vienna Landtag motion, November 2025: about 135,000 people received Vienna minimum income in September 2025', 'https://www.wien.gv.at/ma08/infodat/2025/lg-1492616-2025-lat.pdf'],
  wmsCost: ['Vienna Landtag minutes, 20 October 2026: €1.14B spent on minimum income in 2025', 'https://www.wien.gv.at/mdb/ltg/2026/ltg-015-w-2026-10-20-076.htm'],
  policeWien: ['Stadt Wien: district heads collect signatures for more police; Austria averages 333 officers per 100,000 residents, Vienna fewer', 'https://www.wien.gv.at/politik/favoriten-floridsdorf-unterschriften-mehr-polizei'],
  ghg: ['Stadt Wien energy report: local emissions 2.09 t CO2e per person in 2024, target path 1.91 t', 'https://www.wien.gv.at/spezial/energiebericht/die-stadt-wien-arbeitet-an-der-energiewende/der-klimafahrplan-als-rahmen/'],
  ghgTotal: ['Stadt Wien climate monitoring: total emissions fell from just over 5 Mt (2005) to about 4 Mt CO2e', 'https://www.wien.gv.at/spezial/klimafahrplan-monitoring/einleitung/klimakrise-in-wien-kennwerte-zeigen-die-veranderung/'],
  rausAusGas: ['Vienna environment report 2024/25: about 600,000 gas heaters to replace by 2040 ("Raus aus Gas")', 'https://wien.gv.at/spezial/umweltbericht/themenfelder/energie/'],
  sima: ['Wiener Linien: U2xU5 progress, 12 stations and 11 km in total', 'https://www.wienerlinien.at/u2-u5'],
  ams: ['AMS Wien and Vienna police partnership (December 2026)', 'https://www.ams.at/regionen/wien/news/2026/12/ams-wien-und-wiener-polizei-bauen-ihre-zusammenarbeit-aus'],
  wohnfonds: ['wohnfonds_wien, the city\'s land and renewal fund', 'https://www.wohnfonds.wien.at/'],
  wienEnergie: ['Wien Energie, owned by the city through Wiener Stadtwerke', 'https://www.wienenergie.at/'],
  sozialmarkt: ['Social markets in Vienna (SOMA and others) sell food to low-income households', 'https://www.wien.gv.at/'],
  markets: ['Stadt Wien markets department (MA 59): permanent food markets', 'https://www.wien.gv.at/'],
  wigev: ['Wiener Gesundheitsverbund, the city\'s hospital group', 'https://gesundheitsverbund.at/'],
  old: ['Statistik Austria: about 340,000 Viennese aged 65+ (model estimate from 2025 population)', 'https://www.statistik.at/'],
  sdw: ['Sucht- und Drogenkoordination Wien', 'https://sdw.wien/'],
  fawos: ['FAWOS, Vienna\'s eviction-prevention service (Volkshilfe Wien, funded by the city)', 'https://www.volkshilfe-wien.at/'],
  kiga: ['Stadt Wien: free kindergarten since 2009', 'https://www.wien.gv.at/'],
  waff: ['waff, the Vienna employment promotion fund', 'https://www.waff.at/'],
  parkpickerl: ['Stadt Wien: citywide short-term parking zones since 1 March 2022', 'https://www.wien.gv.at/'],
  innereStadt: ['Stadt Wien: plan for a traffic-calmed 1st district with camera access control (model summary)', 'https://www.wien.gv.at/'],
  schools: ['Vienna Landtag minutes, April 2026: opposition criticises postponed school buildings', 'https://www.wien.gv.at/mdb/ltg/2026/ltg-011-w-2026-04-28-017.htm'],
  airbnb: ['Vienna Building Code amendment (2023): short-term rentals limited to 90 days a year from July 2024', 'https://www.wien.gv.at/'],
  widmung: ['Vienna Building Code: zoning category "subsidised housing" (2019), two-thirds subsidised floor space', 'https://www.wien.gv.at/'],
  wirtschaftsagentur: ['Vienna Business Agency (Wirtschaftsagentur Wien)', 'https://wirtschaftsagentur.at/'],
  cityStaff: ['Stadt Wien, employer of about 65,000 people incl. hospitals (model estimate)', 'https://www.wien.gv.at/'],
  wohnbeihilfe: ['Vienna City Council minutes, 25 March 2026: general housing allowance widened in the 2026 budget', 'https://www.wien.gv.at/mdb/gr/2026/gr-012-w-2026-03-25-008.htm'],
  radoffensive: ['Stadt Wien: cycling offensive (Radwegoffensive) with €130M of investment', 'https://www.5min.at/wien/5202511090821/mit-volldampf-richtung-klimaneutralitaet-wien-machts-vor/'],
  gdp: ['Statistik Austria regional accounts: Vienna gross regional product about €120B (model calibration)', 'https://www.statistik.at/'],
  jobs: ['AMS / Dachverband: about 947,000 employees in Vienna (2026); sector split is a model estimate', 'https://www.ams.at/regionen/wien'],
  budgetCal: ['Vienna budget calendar: draft in autumn, City Council vote in December; accounts in June', 'https://www.wien.gv.at/finanzen/budget/'],
  homelessReg: ['neunerhaus: 11,400 people registered homeless in Vienna in 2023', 'https://www.neunerhaus.at/wp-content/uploads/2025/04/Wien-Wahl-2025-neunerhaus-fragt.pdf'],
  evictRise: ['vienna.at: shelters full in summer 2026, more evictions', 'https://www.vienna.at/wiener-notschlafstelle-musste-erstmals-menschen-abweisen/10532072'],
  winter: ['news.at: winter shelters over 95% full, winter package 2026/27', 'https://www.news.at/politik/winternotquartiere-in-wien-zu-mehr-als-95-prozent-belegt'],
};

// Five area groups of Vienna's 23 districts. Internal ids are kept from the shared engine.
// pop: 1 Jan 2025 (Statistik Austria); units ≈ pop / 2.0 (average household size); inc: median net household income (model estimate
// from district pay); pov: Vienna's ~25% at-risk-of-poverty rate, half spread evenly and half by the minimum-income share (2023); unemp: AMS registered unemployed per resident 15–64 (Nov 2026), scaled to Vienna's AMS rate.
const BOROUGHS = [
  { id: 'BX', name: 'South (10, 11, 12, 23)', pop: 561446, units: 280700, inc: 39000, pov: 28.0, unemp: 13.3, area: 95.1, src: 'pop,income,ams2025', derived: 'unemployment from AMS district counts; poverty derived from the minimum-income share by district; income estimated' },
  { id: 'BK', name: 'West (13–17)', pop: 390553, units: 195300, inc: 41000, pov: 25.0, unemp: 11.3, area: 95.4, src: 'pop,income,ams2025', derived: 'unemployment from AMS district counts; poverty derived from the minimum-income share by district; income estimated' },
  { id: 'MN', name: 'Inner districts (1–9)', pop: 444181, units: 236000, inc: 45000, pov: 21.3, unemp: 9.6, area: 40.4, src: 'pop,income,ams2025', derived: 'unemployment from AMS district counts; poverty derived from the minimum-income share by district; income estimated' },
  { id: 'QN', name: 'Across the Danube (21, 22)', pop: 417709, units: 200000, inc: 46000, pov: 25.0, unemp: 12.3, area: 146.7, src: 'pop,income,ams2025', derived: 'unemployment from AMS district counts; poverty derived from the minimum-income share by district; income estimated' },
  { id: 'SI', name: 'North-west (18, 19, 20)', pop: 214400, units: 110000, inc: 44000, pov: 24.6, unemp: 10.6, area: 37.0, src: 'pop,income,ams2025', derived: 'unemployment from AMS district counts; poverty derived from the minimum-income share by district; income estimated' },
];

// The 23 districts (Bezirke)
const DNAME = { '01': 'Innere Stadt', '02': 'Leopoldstadt', '03': 'Landstraße', '04': 'Wieden', '05': 'Margareten', '06': 'Mariahilf', '07': 'Neubau', '08': 'Josefstadt', '09': 'Alsergrund', '10': 'Favoriten', '11': 'Simmering', '12': 'Meidling', '13': 'Hietzing', '14': 'Penzing', '15': 'Rudolfsheim-Fünfhaus', '16': 'Ottakring', '17': 'Hernals', '18': 'Währing', '19': 'Döbling', '20': 'Brigittenau', '21': 'Floridsdorf', '22': 'Donaustadt', '23': 'Liesing' };

// Jobs by sector (thousands, 2026). prod = €k output per job per year (MODEL CALIBRATION to ~€120B regional product), exp = share sold outside Vienna (assumption)
const SECTORS = [
  { id: 'fin', name: 'Finance, insurance & real estate', jobs: 55, prod: 238, exp: 0.6 },
  { id: 'info', name: 'Information & communication', jobs: 70, prod: 185, exp: 0.55 },
  { id: 'prof', name: 'Professional & business services', jobs: 190, prod: 126, exp: 0.45 },
  { id: 'health', name: 'Health & social work', jobs: 125, prod: 79, exp: 0.1 },
  { id: 'edu', name: 'Private education', jobs: 35, prod: 73, exp: 0.2 },
  { id: 'leis', name: 'Hotels, restaurants & culture', jobs: 75, prod: 66, exp: 0.5 },
  { id: 'retail', name: 'Retail trade', jobs: 75, prod: 73, exp: 0.1 },
  { id: 'whole', name: 'Wholesale trade', jobs: 55, prod: 159, exp: 0.5 },
  { id: 'trans', name: 'Transport & logistics', jobs: 50, prod: 106, exp: 0.3 },
  { id: 'constr', name: 'Construction', jobs: 60, prod: 112, exp: 0 },
  { id: 'manu', name: 'Manufacturing & energy', jobs: 65, prod: 172, exp: 0.6 },
  { id: 'other', name: 'Other services', jobs: 45, prod: 73, exp: 0.05 },
  { id: 'gov', name: 'Public administration & public schools', jobs: 130, prod: 93, exp: 0 },
];

// Real historical series for the Trends tab
const HIST = {
  population: { label: 'Vienna population (millions)', src: 'Statistik Austria censuses 1951–2021; register count 2025', pts: [[1951, 1.616], [1961, 1.628], [1971, 1.620], [1981, 1.531], [1991, 1.540], [2001, 1.550], [2011, 1.715], [2021, 1.921], [2025, 2.028]] },
  completions: { label: 'New homes permitted and completed', src: 'BUWOG/EHL Vienna housing-market reports', rows: [['2019 permitted', 21400], ['2024 completed (est.)', 13200], ['2025 permitted', 5772]] },
};

const CITIES = [
  { id: 'vie', name: 'Vienna', sub: 'Ready to play', ready: true },
  { id: 'nyc', name: 'New York City', sub: 'Ready to play', ready: true, href: '../' },
  { id: 'ber', name: 'Berlin', sub: 'Coming next: data in preparation', ready: false },
  { id: 'lon', name: 'London', sub: 'Coming next: data in preparation', ready: false },
];

