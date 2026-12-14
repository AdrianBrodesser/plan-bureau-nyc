// ===== MODEL ASSUMPTIONS (no official source; every one is tested in the sensitivity tool) =====
const ASSUME = {
  unitCost: { v: 300000, name: 'Public construction cost per home (€)' },
  hhForm: { v: 3000, name: 'Latent household formation (homes/yr)' },
  privPermits: { v: 8000, name: 'Baseline permits outside the plan, private and subsidised (homes/yr)' },
  workersPerUnit: { v: 0.8, name: 'Workers tied up per home in construction' },
  acqCost: { v: 320000, name: 'Price per flat bought (€)' },
  flight: { v: 1, name: 'Top-earner exit response (×)' },
  climateResp: { v: 1, name: 'Investor response to laws (×)' },
  albany: { v: 0.15, name: 'Federal approval chance per quarter' },
  storeReach: { v: 15000, name: 'People served per city grocery hall' },
  storageCost: { v: 0.8e6, name: 'Battery storage cost (€/MW)' },
  windCost: { v: 1.6e6, name: 'Wind power cost, in Lower Austria and Burgenland (€/MW)' },
  effCost: { v: 2.5e6, name: 'Renovation cost per MW of peak avoided (€)' },
  peakGrowth: { v: 12, name: 'Peak demand growth (MW/yr)' },
  expGrowth: { v: 0.030, name: 'Growth of existing city spending (/yr)' },
  jgCost: { v: 35000, name: 'Job-guarantee cost per worker (€/yr)' },
  seatCost: { v: 30000, name: 'Kindergarten place build cost (€)' },
  seatOp: { v: 12000, name: 'Kindergarten place running cost (€/yr)' },
  careTake: { v: 0.66, name: 'Families wanting a place for children under 5 (share)' },
  aideRatio: { v: 0.09, name: 'Care workers needed per person 65+' },
  bondRate: { v: 0.045, name: 'Interest and repayment on new loans (/yr)' },
  storm: { v: 1, name: 'Severity of storms and shocks (×)' },
  eTop: { v: 0.4, name: 'Top 1% response to wealth and inheritance taxes' },
  eCorp: { v: 0.3, name: 'Business response to payroll levies' },
  eSales: { v: 0.4, name: 'Tourist response to the overnight tax' },
  eProp4: { v: 0.2, name: 'Employer response to the U-Bahn levy' },
  passThrough: { v: 1, name: 'Share of property tax and fees passed to renters (service charges)' },
  overrun: { v: 1.12, name: 'Average cost overrun on public projects (×)' },
  adminCap: { v: 1.4, name: 'New plan spending departments can absorb (€B/yr)' },
  migNet: { v: 1, name: 'Households moving in or out over net gains and losses (×)' },
  stayWork: { v: 0.35, name: 'Share of leavers who keep their Vienna job and commute in' },
  matElast: { v: 0.2, name: 'Construction price rise per 100% more building in the city' },
  reviewCap: { v: 1, name: 'Zoning and permit capacity (×)' },
  installCap: { v: 180, name: 'Batteries, solar and renovations the trades can install (MW/yr)' },
  convert: { v: 1, name: 'Landlords taking regulated flats off the market (×)' },
  avoidLR: { v: 1, name: 'Long-run growth of tax avoidance (×)' },
};
// Vienna start-of-game anchors used across the engine
// borrowing for the investment programme already in the budget: €1.46B in 2027, falling as the city consolidates (model path)
function baseLoan(y) { return { 2027: 1.46, 2028: 1.2, 2029: 1.0, 2030: 0.8 }[y] ?? 0.6; }
const POP0 = 2040000, UNITS0 = 1060000, LF0 = 1080000, SHORT0 = 40000, GWH0 = 8000, RIDES0 = 903, SHELT0 = 7000, INSEC0 = 0.06;
const A0 = () => Object.fromEntries(Object.entries(ASSUME).map(([k, o]) => [k, o.v]));

// ===== LAWS =====
// effects: privBuild (× private permits), rentG (pp/yr rent growth), climate (long-run business climate shift ÷8), flight (%/qtr top earners), support (static Δ),
// info (planning information quality), op ($B/yr operating cost), capex ($B one-off), legal (risk points/qtr), albany (needs State approval)
const LAWS = [
  { id: 'housing', name: 'Council-housing rents', opts: [
    { id: 'h0', name: 'Rents rise with the legal cap', desc: 'Wiener Wohnen, the city landlord of about 220,000 flats, raises rents each April as far as federal law allows. The federal rent brake caps regulated rents at +1% in 2026 and +2% in 2027, then at half of inflation above 3%.', prec: 'Real: the Vienna reference rent (Richtwert) rose from €6.67 to €6.74 per m² on 1 April 2026, its first rise since 2023.', src: 'rentBrake', rgb: true, fx: {} },
    { id: 'h1', name: 'Freeze council-housing rents', desc: 'Keep Gemeindebau rents where they are, every year anew. Wiener Wohnen loses rent income it needs for repairs, and federal rules still apply to private landlords. You decide this each spring with the housing councillor; NEOS want the money for repairs instead.', prec: 'Real: regulated rents were frozen by federal law in 2025; Vienna did not raise Gemeindebau rents in 2023–25 beyond what the law forced.', src: 'rentBrake', rgb: true, fx: { rentG: -0.6, climate: -0.1, support: 2, maint: -0.15, privBuild: 0.99 } },
    { id: 'h2', name: 'Rent caps for every flat', desc: 'Extend the reference-rent system to all private rentals, including new buildings, with yearly rises capped at inflation. Tenancy law (Mietrechtsgesetz) is federal law, so the Nationalrat must pass it.', prec: 'Berlin\'s rent cap (Mietendeckel, 2020) was struck down by Germany\'s Constitutional Court in 2021 because rent law was federal.', fx: { rentG: -2.2, climate: -1, support: 4, maint: -0.3, privBuild: 0.7, legal: 0.8, albany: true } },
    { id: 'h3', name: 'Buy rental buildings for the city', desc: 'The city buys private apartment buildings at market prices and runs them as council housing (rent about 25% of income). Unlocks the purchase budget in the Plan.', prec: 'Red Vienna built about 64,000 council flats in 1923–34, financed by the housing construction tax; the city also bought land and buildings at depressed prices.', fx: { rentG: -1.2, climate: -0.4, support: 3, privBuild: 0.9, legal: 0.4, acquire: true } },
    { id: 'h4', name: 'Expropriate large landlords without compensation', desc: 'Seize buildings of large investors. Breaks the constitutional protection of property (Art. 5 Basic Law 1867) and the European Convention on Human Rights; courts and capital react hard.', prec: 'Berlin\'s 2021 "Deutsche Wohnen & Co. enteignen" referendum won 59.1%, but even it assumed compensation; never carried out.', fx: { rentG: -2.5, climate: -9, support: 0, privBuild: 0.15, flight: -2.5, legal: 9, seize: true } },
  ]},
  { id: 'land', name: 'Land', opts: [
    { id: 'l0', name: 'Today\'s land policy', desc: 'The city land fund (wohnfonds_wien) buys land for subsidised housing and runs developer competitions; the rest is private land rezoned by the City Council.', prec: 'wohnfonds_wien since 1984; it owns about 2.6 million m² of land reserves.', src: 'wohnfonds', fx: {} },
    { id: 'l1', name: 'Tax land, not buildings', desc: 'Replace the outdated property tax with a land value tax so that empty plots and car parks cost money to hold. The property tax base is federal law.', prec: 'Pittsburgh used a split-rate land tax from 1913 to 2001; Austria\'s assessed values date from 1973.', fx: { privBuild: 1.1, support: -1, climate: 0.2, legal: 0.3, albany: true } },
    { id: 'l2', name: 'Bigger city land bank', desc: 'Double the land fund\'s purchases and give land to non-profit builders on long leases (Baurecht). Lowers public construction cost about 8%.', prec: 'Vienna\'s land fund already does this on a smaller scale; Ulm (Germany) has bought land ahead of rezoning since 1891.', src: 'wohnfonds', fx: { op: 0.08, costMult: 0.92, legal: 0.1 } },
  ]},
  { id: 'energy', name: 'Wien Energie', opts: [
    { id: 'e0', name: 'Run commercially, pay dividends', desc: 'Wien Energie is owned by the city through Wiener Stadtwerke. It sets prices like a company and pays dividends to the city budget. District-heating prices nearly doubled in the 2022 energy crisis.', prec: 'Status quo. In 2022 the city lent Wien Energie up to €1.4B when gas-market collateral calls spiked.', src: 'wienEnergie', fx: {} },
    { id: 'e1', name: 'Social tariffs and a price cap', desc: 'Low-income households get a cheaper electricity and heating tariff; district heating may rise only with costs. The city gives up about €80M a year in profit.', prec: 'Wien Energie\'s "Sozialtarif" covers some households; Vienna paid energy bonuses in 2022–23.', fx: { op: 0.08, energyCost: 0.95, support: 1 } },
    { id: 'e2', name: 'Run Wien Energie at cost, no dividends', desc: 'The utility charges only what supply and the switch to renewables cost. Prices fall about 10%; the budget loses its dividend (about €0.25B a year) and NEOS object.', prec: 'Model assumption based on Wiener Stadtwerke\'s dividend to the city.', fx: { op: 0.25, energyCost: 0.88, climate: -0.2, support: 2 } },
  ]},
  { id: 'food', name: 'Food', opts: [
    { id: 'f0', name: 'Market, social markets and minimum income', desc: 'Private supermarkets; charity-run social markets sell cheap food to low-income households; Vienna\'s minimum income (Mindestsicherung) covers food in cash.', prec: 'Status quo.', src: 'sozialmarkt', fx: {} },
    { id: 'f1', name: 'City grocery pilot in the municipal markets', desc: 'Five city-run grocery halls in the municipal markets (Viktor-Adler-Markt, Brunnenmarkt and others) sell staples near cost. About €6M per store to fit out.', prec: 'Vienna runs 17 permanent food markets through its markets department (MA 59); Atlanta tried a city grocery pilot (2024).', src: 'markets', fx: { storesCap: 5, support: 1 } },
    { id: 'f2', name: 'Public grocery network', desc: 'Scale city stores to a citywide network. Set the build rate in the Plan.', prec: 'Konsum Österreich, the co-operative chain, had over 1,000 shops before it collapsed in 1995.', fx: { storesCap: 9999, support: 2 } },
    { id: 'f3', name: 'Staple price controls', desc: 'Legal maximum prices on staples. Cheaper food now, but supermarkets stock less. Price law (Preisgesetz) is federal.', prec: 'Austria\'s Preisgesetz allows federal price caps; Hungary capped staple prices in 2022 and saw shortages.', fx: { foodPrice: -0.1, privFood: -2.5, support: 3, black: 2, legal: 1.5, albany: true } },
    { id: 'f4', name: 'Ration cards for staples', desc: 'Every resident gets a monthly staples quota. Hunger falls, but choice and support fall too.', prec: 'Austrian food ration cards 1939–53.', fx: { ration: true, support: -6, black: 3, op: 0.12 } },
  ]},
  { id: 'transit', name: 'Public transport fares', opts: [
    { id: 't0', name: '€467 annual pass, then with inflation', desc: 'The Wiener Linien annual pass rose from €365 to €467 in January 2026 and follows inflation from 2027 (€483.10); a single ticket costs €3.20. The city owns Wiener Linien and sets the fares.', prec: 'Status quo. About 1.34 million people held a season ticket in 2025.', src: 'fares2026', fx: {} },
    { id: 't1', name: 'Back to the €365 pass', desc: 'Return to "one euro a day". Costs about €0.1B a year in lost fares; more people buy passes.', prec: 'Vienna\'s €365 pass (2012–25) roughly doubled the number of annual-pass holders.', src: 'fares2026', fx: { op: 0.1, rides: 0.02, support: 2 } },
    { id: 't2', name: 'Fare-free public transport', desc: 'Buses, trams and U-Bahn free in Vienna: replace about €0.75B a year of fares. Regional trains (ÖBB) in the city must be paid for too.', prec: 'Luxembourg made all public transport free in 2020; Tallinn in 2013.', src: 'wlBilanz', fx: { op: 0.8, rides: 0.1, support: 3 } },
  ]},
  { id: 'health', name: 'Health care', opts: [
    { id: 'm0', name: 'City hospitals and health-insurance doctors', desc: 'The Vienna Health Association (WIGEV) runs the big public hospitals; family doctors are paid by the federal health insurer ÖGK. Many practices take no new patients.', prec: 'Status quo.', src: 'wigev', fx: {} },
    { id: 'm1', name: 'Primary-care centres in every district', desc: 'Team practices with doctors, nurses and social workers, open long hours. The city co-funds with ÖGK and builds the premises. Needs about 1,500 more health workers.', prec: 'Austria\'s primary-care units (PVE) since 2017; Vienna had about 40 by 2025.', fx: { op: 0.15, life: 0.05, support: 2, healthNeed: 1500 } },
    { id: 'm2', name: 'City-employed doctors for everyone', desc: 'The city hires family doctors directly and treats everyone free. The health insurer and federal law must agree.', prec: 'Cuba\'s polyclinic system; Brazil\'s Family Health teams.', fx: { op: 1.2, life: 0.08, support: 3, climate: -0.2, legal: 1, albany: true, healthNeed: 3500 } },
  ]},
  { id: 'elder', name: 'Long-term care', opts: [
    { id: 'o0', name: 'Care through the Fonds Soziales Wien', desc: 'About 340,000 Viennese are 65+. The city\'s social fund (FSW) pays providers such as Caritas and Volkshilfe for home care and care homes.', prec: 'Status quo.', src: 'old', fx: {} },
    { id: 'o1', name: 'Care co-ops and better pay for carers', desc: 'City-backed care co-ops employ carers on higher pay and fixed hours; fewer quit, more join.', prec: 'Cooperative Home Care Associates (New York, 1985); Buurtzorg (Netherlands, 2006) nurse-led teams.', fx: { op: 0.25, aideGrow: 0.006, support: 2, morale: 0.001 } },
  ]},
  { id: 'safety', name: 'Public safety', opts: [
    { id: 'z0', name: 'Federal police plus city social work', desc: 'Vienna has no city police: about 7,000 federal officers work for the Vienna police directorate. The city runs social workers in parks and stations (SAM) and youth work.', prec: 'Status quo. Vienna has fewer officers per resident than the rest of Austria.', src: 'policeWien', fx: {} },
    { id: 'z1', name: 'Crisis teams for mental-health calls', desc: 'City teams of psychiatric nurses and social workers answer mental-health emergencies around the clock, so officers and ambulances are freed. About €60M a year.', prec: 'Denver STAR (2020) and Vienna\'s existing psychosocial service (PSD) crisis line.', fx: { op: 0.06, prevent: 0.6, lowlevel: -0.1, trust: 3, support: 1 } },
    { id: 'z2', name: 'Demand 1,000 more officers', desc: 'Push the Interior Ministry to post more police to Vienna. It costs the city nothing but needs the federal government; Greens and youth workers object to more patrols in parks.', prec: 'Real: district heads in Favoriten and Floridsdorf collected signatures for more police in 2026.', src: 'policeWien', fx: { lowlevel: 0.1, trust: -2, support: 1, albany: true } },
    { id: 'z3', name: 'Violence prevention in every hotspot', desc: 'Social workers, youth centres and conflict mediators at Reumannplatz, Praterstern, Yppenplatz and other hotspots, plus knife-crime prevention in schools. About €0.1B a year.', prec: 'Glasgow\'s Violence Reduction Unit (2005) cut knife crime with prevention work.', fx: { op: 0.1, prevent: 1, lowlevel: -0.2, trust: 4, support: 0.5 } },
  ]},
  { id: 'drugs', name: 'Drugs and overdose', opts: [
    { id: 'x0', name: 'Addiction services, no consumption room', desc: 'Sucht- und Drogenkoordination Wien runs counselling, substitution treatment and the Jedmayer centre at Gumpendorfer Straße. Federal drug law has no legal basis for supervised consumption rooms.', prec: 'Status quo.', src: 'sdw', fx: {} },
    { id: 'x1', name: 'Supervised consumption rooms', desc: 'Two rooms where people use drugs under medical supervision. Needs a change to the federal narcotics law (Suchtmittelgesetz).', prec: 'Germany, Switzerland and Denmark run such rooms; studies found fewer overdose deaths nearby.', fx: { op: 0.02, od: -0.12, legal: 0.5, support: -0.5, albany: true } },
    { id: 'x2', name: 'Treatment and housing first', desc: 'Treatment on demand and a flat for everyone leaving detox, without preconditions. About €40M a year.', prec: 'Vienna\'s Housing First programme (neunerhaus, since 2012); Finland\'s Housing First.', fx: { op: 0.04, od: -0.05, jail: -0.06, lowlevel: -0.1, trust: 2 } },
    { id: 'x3', name: 'Decriminalise possession', desc: 'Small amounts of any drug become an administrative matter with a referral to treatment. Austria already uses "treatment instead of punishment", but police still report every case. Federal law.', prec: 'Portugal decriminalised in 2001 alongside large treatment spending.', fx: { jail: -0.06, lowlevel: -0.15, trust: 2, support: -2, albany: true } },
  ]},
  { id: 'evict', name: 'Evictions', opts: [
    { id: 'v0', name: 'Eviction prevention (FAWOS)', desc: 'The city\'s eviction-prevention service contacts tenants after the court notifies it; the federal Wohnschirm fund pays some arrears. Evictions rose again in 2026.', prec: 'Status quo.', src: 'fawos', fx: {} },
    { id: 'v1', name: 'Arrears fund for every threatened tenant', desc: 'The city pays arrears for tenants who fell behind after job loss or illness, with debt advice. About €60M a year.', prec: 'Model assumption based on FAWOS case numbers.', fx: { op: 0.06, evict: -0.35, support: 1 } },
    { id: 'v2', name: 'No eviction into homelessness', desc: 'Before any eviction the city pays the debt or moves the household into a council flat. Landlords get paid; nobody ends up in a shelter. About €0.12B a year.', prec: 'Finland\'s Housing First keeps evictions into homelessness rare.', fx: { op: 0.12, evict: -0.7, support: 1.5, privBuild: 0.99 } },
    { id: 'v3', name: 'Eviction moratorium', desc: 'Stop all residential evictions. Tenancy law is federal; landlords lose income, some stop maintaining buildings.', prec: 'Austria paused evictions for unpaid rent in spring 2020 (COVID laws).', fx: { evict: -0.95, privBuild: 0.92, maint: 0.3, legal: 2, support: 0.5, albany: true } },
  ]},
  { id: 'work', name: 'Ownership of enterprises', opts: [
    { id: 'w0', name: 'Private firms, works councils', desc: 'Firms with 5+ staff can elect a works council; workers hold a third of supervisory board seats in large companies.', prec: 'Status quo (Labour Constitution Act 1974).', fx: {} },
    { id: 'w1', name: 'Worker co-op conversion fund', desc: 'The Vienna Business Agency finances buy-outs of retiring owners\' firms by their workers.', prec: 'Mondragon, Spain; Italy\'s Marcora Law (1985).', fx: { op: 0.03, morale: 0.004, support: 1 } },
    { id: 'w2', name: 'Parity co-determination', desc: 'Workers elect half of the supervisory board in firms over 500 staff. Company law is federal.', prec: 'Germany\'s Co-determination Act (1976).', fx: { morale: 0.006, climate: -1, legal: 2.5, support: 1, albany: true } },
    { id: 'w3', name: 'Socialise large enterprises', desc: 'Take over banks and large firms. Far outside a city\'s powers; capital and firms leave.', prec: 'Austria nationalised heavy industry and big banks in 1946–47 and privatised most of it from the 1980s.', fx: { climate: -15, flight: -5, legal: 10, support: -2, morale: -0.01, nationalize: true } },
  ]},
  { id: 'labor', name: 'Jobs & wages', opts: [
    { id: 'j0', name: 'AMS and waff as now', desc: 'Unemployment 11.6% (November 2026, national method), the highest of any state. The federal job service AMS runs placement; the city\'s fund waff pays training.', prec: 'Status quo.', src: 'amsNov', fx: {} },
    { id: 'j1', name: 'Job guarantee', desc: 'Everyone out of work for a year gets a public job at collective-agreement pay: care, repairs, retrofits, urban greening. About €35,000 per worker-year; the AMS saves some benefits.', prec: 'Real: the job-guarantee pilot in Gramatneusiedl, Lower Austria (2020–24), ended long-term unemployment there.', fx: { jg: true, support: 3 } },
    { id: 'j2', name: 'Pay ratio cap 1:5', desc: 'No employer may pay its top earner more than 5× its lowest wage. Federal law.', prec: 'Switzerland\'s 1:12 initiative was rejected by 65% in 2013.', fx: { flight: -1.5, climate: -4, support: 2, legal: 3, morale: -0.002, albany: true } },
  ]},
  { id: 'care', name: 'Child care', opts: [
    { id: 'c0', name: 'Free kindergarten', desc: 'Kindergarten has been free (except meals) since 2009. Almost every child aged 3–5 attends; places for children under 3 are short in some districts, and there are too few educators.', prec: 'Status quo.', src: 'kiga', fx: {} },
    { id: 'c1', name: 'A guaranteed place from age 1', desc: 'A free place for every child from the first birthday whose family wants one. More families ask, so you must build places and train educators in the Plan.', prec: 'Germany made a place from age 1 a legal right in 2013; Quebec\'s low-fee child care (1997).', fx: { universal: true, support: 3 } },
  ]},
  { id: 'cuny', name: 'Training and adult education', opts: [
    { id: 'u0', name: 'waff and colleges as now', desc: 'Universities are federal and mostly tuition-free. The city funds training through waff and the University of Applied Sciences FH Campus Wien.', prec: 'Status quo.', src: 'waff', fx: {} },
    { id: 'u1', name: 'Free training for every adult', desc: 'Anyone can retrain for a skilled job at the city\'s cost with living support. About €0.12B a year; 3,000 more training places a year for the plan.', prec: 'Vienna\'s Ausbildungsgarantie for under-25s; Denmark\'s adult vocational training.', fx: { op: 0.12, cunyCap: 3000, support: 2 } },
  ]},
  { id: 'method', name: 'Planning method', opts: [
    { id: 'p0', name: 'Annual budget process', desc: 'Departments bid, the finance department and the City Council decide once a year.', prec: 'Status quo.', fx: { info: 0.55 } },
    { id: 'p1', name: 'Material balances (Gosplan)', desc: 'A central office balances every resource in physical units and issues targets. Bulk purchasing cuts costs 5%, but departments hoard and misreport.', prec: 'USSR Gosplan 1928–91.', fx: { info: 0.45, op: 0.06, costMult: 0.95, support: -1, noise: 1.4 } },
    { id: 'p2', name: 'Cybernetic planning', desc: 'Real-time data from every department and supplier feeds a planning room. €0.3B to build; information quality rises over 6 quarters.', prec: 'Chile\'s Project Cybersyn (1971–73).', fx: { info: 0.8, infoRamp: 6, capex: 0.3, op: 0.08, support: -1 } },
    { id: 'p3', name: 'Participatory planning', desc: 'District assemblies set priorities; slower but trusted.', prec: 'Porto Alegre participatory budget (1989); Vienna\'s Klimateam district budgets (since 2022).', fx: { info: 0.65, op: 0.04, support: 4, lag: 1 } },
    { id: 'p4', name: 'Market socialism', desc: 'Public and co-op firms compete with prices; the plan sets only investment.', prec: 'Oskar Lange\'s model (1936); Yugoslavia 1950s–80s.', fx: { info: 0.75, climate: -0.3, morale: 0.003 } },
  ]},
  { id: 'road', name: 'Cars and parking', opts: [
    { id: 'r0', name: 'Citywide parking permit', desc: 'Short-term parking zones cover the whole city since March 2022; residents pay €13 a month for a permit (2026). There is no road toll.', prec: 'Status quo. Car trips fell as parking zones spread.', src: 'parkpickerl', fx: {} },
    { id: 'r1', name: 'Car-free inner city', desc: 'Only residents, deliveries and taxis may drive into the 1st district, checked by cameras. Needs the federal road law (StVO) to allow camera checks.', prec: 'Real: Vienna planned this from 2023 and waited for the federal law change.', src: 'innereStadt', fx: { support: -0.5, albany: true } },
    { id: 'r2', name: 'City toll', desc: 'A charge for every car entering Vienna plus a per-km charge inside the city. Large cuts in traffic and emissions; needs federal law and Lower Austria\'s commuters will be furious.', prec: 'Stockholm\'s congestion tax since 2007; London since 2003.', fx: { support: -3, legal: 0.5, albany: true } },
    { id: 'r3', name: 'Cheaper parking', desc: 'Halve parking charges and the permit price. Car owners are pleased; traffic and emissions rise and the city loses about €0.15B a year.', prec: 'Model assumption.', fx: { support: 1, op: 0.15 } },
  ]},
  { id: 'classsize', name: 'Schools', opts: [
    { id: 'cs0', name: 'Build schools on today\'s plan', desc: 'The city builds and runs compulsory-school buildings; teachers are paid by the federal state. Several school projects were postponed in 2026 to save money, and many classes are crowded with children who just arrived.', prec: 'Status quo.', src: 'schools', fx: {} },
    { id: 'cs1', name: 'Full school-building programme and support staff', desc: 'Restore postponed schools and pay for social workers, school psychologists and German-language support staff in every school.', prec: 'Model assumption: about €0.15B a year on top of school building.', fx: { op: 0.15, support: 1, morale: 0.002 } },
    { id: 'cs2', name: 'Postpone more school buildings', desc: 'Save money by delaying new schools and extensions. Classes stay crowded; parents and teachers object.', prec: 'Real: the city postponed school projects in 2026.', src: 'schools', fx: { op: -0.08, support: -1, morale: -0.002 } },
  ]},
  { id: 'carbon', name: 'Climate rules', opts: [
    { id: 'g0', name: 'Out of gas by 2040, step by step', desc: 'About 600,000 gas heaters must be replaced by 2040. No new gas heating in new buildings; the city plans district-heating zones and pays renovation grants (about €60M a year).', prec: 'Vienna\'s "Raus aus Gas" programme since 2022; climate-neutral target 2040.', src: 'rausAusGas', fx: {} },
    { id: 'g1', name: 'Binding heating plan', desc: 'Every building gets a date by which it must connect to district heating or install a heat pump, with grants for co-operative and council housing.', prec: 'Denmark\'s heat planning since 1979.', fx: { op: 0.1, climate: -0.2, support: -0.5, elec: 0.01 } },
    { id: 'g2', name: 'Gas heating phase-out by 2035', desc: 'Every gas heater must be replaced by 2035; the city pays half for low-income homes. Needs many more installers.', prec: 'Phase-out rules in Germany\'s Building Energy Act (2024) and the Netherlands.', fx: { op: 0.3, climate: -0.4, support: -1.5, rentG: 0.2, elec: 0.03 } },
  ]},
  { id: 'firms', name: 'How public enterprises are run', opts: [
    { id: 'k0', name: 'City departments and city companies', desc: 'Wiener Wohnen, Wiener Linien, Wien Energie and the hospitals run as city departments or companies with fixed budgets and few incentives either way.', prec: 'Status quo.', fx: {} },
    { id: 'k1', name: 'Output targets', desc: 'Managers are judged on units delivered. Output rises at first, but they hide spare capacity, hoard inputs, cut quality and over-report results.', prec: 'Soviet enterprises under gross-output plans; Berliner (1957), Kornai (1980).', fx: { support: -1 } },
    { id: 'k2', name: 'Self-financing enterprises', desc: 'Each enterprise must cover its costs from its revenue. Hard budgets cut waste and raise quality; loss-makers shrink and lay off staff.', prec: 'Soviet khozraschet reforms (1965, 1987); Hungary\'s New Economic Mechanism (1968).', fx: { op: 0.02, morale: -0.001 } },
    { id: 'k3', name: 'Worker self-management', desc: 'Elected workers\' councils run each enterprise and share its income. Quality and morale rise; councils push wages up and hire cautiously.', prec: 'Yugoslavia 1950–89; Ward (1958) "The firm in Illyria".', fx: { morale: 0.004, support: 2 } },
    { id: 'k4', name: 'Negotiated coordination', desc: 'Enterprises, workers, users and the bureau negotiate plans together. Better information and trust, more meetings.', prec: 'Devine (1988) "Democracy and Economic Planning"; Austria\'s social partnership.', fx: { op: 0.03, support: 1.5, lag: 0.5 } },
  ]},
  { id: 'office', name: 'Short-term rentals', opts: [
    { id: 'of0', name: '90-day limit', desc: 'Since July 2024 whole flats may be rented to tourists for at most 90 days a year without a permit, and not at all in residential zones.', prec: 'Status quo (Vienna Building Code 2023 amendment).', src: 'airbnb', fx: {} },
    { id: 'of1', name: 'Ban whole-flat tourist rentals', desc: 'No whole-flat short-term rentals at all outside hotel zones. About 3,000 flats a year return to long-term tenants after two years.', prec: 'Barcelona plans to end all tourist-flat licences by 2028.', fx: { support: 0.5, climate: -0.05 } },
    { id: 'of2', name: 'Enforcement push', desc: 'More inspectors and data requests to the platforms. Some flats return; the rules stay as they are.', prec: 'Model assumption.', fx: { op: 0.01 }, mayor: true },
  ]},
  { id: 'antidisp', name: 'Rezoning for subsidised housing', opts: [
    { id: 'ad0', name: 'Scrap the subsidised-housing zoning', desc: 'Developers may build free-market flats on newly rezoned land. Builders build more; rents near new U-Bahn stations and parks rise faster.', prec: 'The rule was introduced in 2019; developers call it a brake on building.', src: 'widmung', fx: {} },
    { id: 'ad1', name: 'Two-thirds subsidised on rezoned land', desc: 'When land is rezoned for housing, two-thirds of the floor space must be subsidised housing with capped rents and land prices. In force since 2019.', prec: 'Real: Vienna Building Code, "Widmungskategorie geförderter Wohnbau" (2019).', src: 'widmung', fx: { climate: -0.1, legal: 0.2, support: 0.5 } },
    { id: 'ad2', name: 'Subsidised zoning plus a land fund', desc: 'Keep the rule and give the land fund €80M a year to buy land before it is rezoned, so the city captures the rise in value: about 1,500 more homes a year in permanent public or co-op ownership.', prec: 'Model assumption: €55,000 of city money per home.', src: 'widmung', fx: { op: 0.08, climate: -0.15, legal: 0.2, support: 1 } },
  ]},
  { id: 'shops', name: 'Small shops', opts: [
    { id: 'sh0', name: 'Grants and advice', desc: 'The Vienna Business Agency pays grants for shop fronts and new businesses in empty ground floors.', prec: 'Status quo.', src: 'wirtschaftsagentur', fx: {} },
    { id: 'sh1', name: 'Commercial rent caps', desc: 'Small shops get capped rent rises and longer leases. Commercial tenancy is federal law.', prec: 'Austria\'s tenancy law covers some old commercial leases; New York had commercial rent control 1945–63.', fx: { albany: true, climate: -0.3, legal: 0.6, support: 1 } },
    { id: 'sh2', name: 'Levy on long-empty shops', desc: 'Owners who keep a ground-floor shop empty for more than a year pay a levy, which pushes rents down. The vacancy-levy power covers homes, so this needs federal law.', prec: 'San Francisco voters passed an empty-storefront tax in 2020.', fx: { albany: true, climate: -0.1, support: 0.5 } },
  ]},
  { id: 'hiring', name: 'City hiring', opts: [
    { id: 'hr0', name: 'Normal hiring', desc: 'Departments fill posts through the city\'s HR department. Nurses, educators and bus drivers are hard to find.', prec: 'Status quo.', src: 'cityStaff', fx: {}, mayor: true },
    { id: 'hr1', name: 'Hiring push', desc: 'Faster recruiting, paid training and bonuses for hard-to-fill jobs. New programmes get their staff about twice as fast.', prec: 'Wiener Linien trained 540 new drivers in 2025.', src: 'wlBilanz', fx: { op: 0.05, morale: 0.002 }, mayor: true },
    { id: 'hr2', name: 'Hiring freeze', desc: 'Replace only one of every two people who leave. Saves money quickly; services and new programmes fall behind.', prec: 'The 2027 budget already asks almost every department to save.', src: 'budget27', fx: { morale: -0.004, support: -0.5 }, mayor: true },
  ]},
  { id: 'mta', name: 'Wiener Linien service', opts: [
    { id: 'mt0', name: 'Today\'s service', desc: 'Wiener Linien carried 903 million passengers in 2025. The city covers its losses and most of its investment.', prec: 'Status quo.', src: 'wlBilanz', fx: {} },
    { id: 'mt1', name: 'More trams and buses in the outer districts', desc: 'Shorter waits on routes in Favoriten, Floridsdorf, Donaustadt and Liesing: about €80M a year.', prec: 'Model assumption: about 2% more riders.', fx: { op: 0.08, rides: 0.02, support: 0.5 } },
    { id: 'mt2', name: 'Half-price passes for low incomes', desc: 'Everyone with a low income gets the reduced pass, not only people on minimum income (Mobilpass). About €40M a year.', prec: 'Vienna\'s Mobilpass gives a reduced annual pass to minimum-income recipients.', fx: { op: 0.04, rides: 0.01, support: 1 } },
  ]},
  { id: 'immig', name: 'Integration and asylum', opts: [
    { id: 'im0', name: 'Integration programmes as now', desc: 'Asylum and residence law are federal. The city runs Start Wien for newcomers, German courses and youth colleges; refugees with subsidiary protection get Vienna\'s minimum income.', prec: 'Status quo. About 36% of Viennese are foreign citizens.', src: 'popStat', fx: {} },
    { id: 'im1', name: 'German courses and legal aid for all newcomers', desc: 'A course place within a month of arrival, legal advice and job coaching. About €40M a year more. Fewer people stay stuck on minimum income.', prec: 'Model assumption: newcomers find work about 30% sooner.', fx: { op: 0.04, support: 0.5 } },
    { id: 'im2', name: 'Push for a residence rule for refugees', desc: 'Ask the federal government to make recognised refugees live in the state that processed them, so fewer move to Vienna. Lowers costs; refugees, Greens and human-rights lawyers object.', prec: 'Real: Mayor Ludwig called for a residence requirement in 2024–25; Germany has one (Wohnsitzauflage, 2016).', fx: { support: -0.5, albany: true } },
  ]},
  { id: 'vouchers', name: 'Housing allowance (Wohnbeihilfe)', opts: [
    { id: 'vo0', name: 'Housing allowance as now', desc: 'Low-income tenants get a monthly housing allowance from the city; the 2026 budget widened the general allowance.', prec: 'Status quo.', src: 'wohnbeihilfe', fx: {} },
    { id: 'vo1', name: 'Cut the allowance', desc: 'Tighter income limits and lower amounts. Saves about €40M a year; more people fall behind on rent and lose their homes.', prec: 'Model assumption.', fx: { op: -0.04, shOut: -60, shIn: 50, support: -0.5 } },
    { id: 'vo2', name: 'Allowance for every low-income renter', desc: 'Nobody below the poverty line pays more than a third of income in rent; the city pays the rest. More people leave homeless services or never enter them; more renters compete for cheap flats.', prec: 'Model assumption: about €0.25B a year.', fx: { op: 0.25, shOut: 150, shIn: -120, rentG: 0.1, support: 1 } },
  ]},
  { id: 'streets', name: 'Cycling, trams and street space', opts: [
    { id: 'st0', name: 'Today\'s pace', desc: 'About 20 km of new cycle routes a year under the cycling offensive, new tram lines 12 and 27 (2025), and "Raus aus dem Asphalt" greening.', prec: 'Status quo.', src: 'radoffensive', fx: {}, mayor: true },
    { id: 'st1', name: 'Double the cycle routes, tram priority everywhere', desc: 'About 40 km of protected cycle routes a year and traffic-light priority for every tram and bus. Drivers and some district heads object.', prec: 'Paris built over 1,000 km of cycle lanes from 2015.', fx: { op: 0.03, support: -0.4, car: -0.02, rides: 0.01 }, mayor: true },
    { id: 'st2', name: 'Superblocks in every district', desc: 'Through traffic out of residential blocks, school streets closed to cars, parking turned into trees and benches. Big gains for walkers and riders; car owners and many shops push back.', prec: 'Barcelona\'s superilles (2016); Vienna\'s Supergrätzl pilot in Favoriten (2022).', fx: { op: 0.06, support: -1, rides: 0.03, car: -0.06 }, mayor: true },
  ]},
  { id: 'landuse', name: 'Land use and rezonings', opts: [
    { id: 'lu0', name: 'Rezonings at today\'s pace', desc: 'The planning department drafts zoning plans; district councils comment and the City Council votes. Building permits fell from 21,400 homes in 2019 to 5,772 in 2025.', prec: 'Status quo.', src: 'permits', fx: {} },
    { id: 'lu1', name: 'Rezone near U-Bahn and S-Bahn stations', desc: 'More and denser housing land around stations, including on car parks and low-rise commercial land. More private homes after two years; nearby rents rise.', prec: 'Model assumption: about 6% more private permits.', fx: { op: 0.01, privBuild: 1.06, support: -0.5 } },
    { id: 'lu2', name: 'Faster permits', desc: 'Digital permits, deadlines for the building authority and fewer expert opinions. More homes get through sooner; neighbours have less time to object.', prec: 'Model assumption: about 3% more private permits.', src: 'permits', fx: { privBuild: 1.03 }, mayor: true },
  ]},
];

const TRAIN = [
  { id: 'constr', name: 'Construction apprenticeships', qtrs: 4, cost: 15000, to: 'constr', max: 5000 },
  { id: 'nurse', name: 'Nursing (FH degree and care assistants)', qtrs: 8, cost: 45000, to: 'health', max: 3000 },
  { id: 'teach', name: 'School social workers and support staff', qtrs: 6, cost: 30000, to: 'gov', max: 2000 },
  { id: 'elec', name: 'Energy trades (installers, heat pumps)', qtrs: 6, cost: 25000, to: 'constr', max: 3000 },
  { id: 'ece', name: 'Kindergarten educators (college courses)', qtrs: 4, cost: 20000, to: 'health', max: 3000 },
  { id: 'aide', name: 'Home helpers (short course)', qtrs: 1, cost: 4000, to: 'health', max: 6000, short: true },
  { id: 'plan', name: 'Planners & data analysts', qtrs: 4, cost: 25000, to: 'gov', max: 800 },
  { id: 'doc', name: 'Medical school + specialist training', qtrs: 28, cost: 300000, to: 'health', max: 300 },
];

const CAPITAL = [
  { id: 'build', name: 'New council housing (Gemeindebau NEU)', max: 3, step: 0.05, note: 'At the current cost per flat' },
  { id: 'nycha', name: 'Council-housing renovation (on top of Wiener Wohnen\'s plan)', max: 1.5, step: 0.05, note: 'Wiener Wohnen spends about €0.5B a year on its estates; many 1950s–70s blocks need full renovation (assumption)' },
  { id: 'acq', name: 'Buy rental buildings', max: 4, step: 0.1, note: 'Needs "Buy rental buildings for the city"' },
  { id: 'storage', name: 'Battery storage', max: 0.6, step: 0.02, note: '≈ €0.8M per MW, online after 4 quarters' },
  { id: 'solar', name: 'Rooftop solar (solar offensive)', max: 0.6, step: 0.02, note: '≈ €1.0M per MW, 25% counts at peak' },
  { id: 'wind', name: 'Wind farms in Lower Austria and Burgenland (Wien Energie)', max: 1, step: 0.02, note: '≈ €1.6M per MW, 12-quarter lead time' },
  { id: 'eff', name: 'Building renovation', max: 1, step: 0.02, note: '≈ €2.5M per MW of peak avoided, cuts emissions' },
  { id: 'stores', name: 'City grocery halls', max: 0.2, step: 0.006, note: '≈ €6M per store, opens after 6 quarters' },
  { id: 'care', name: 'Kindergarten places', max: 1, step: 0.02, note: '≈ €30,000 per place, opens after 4 quarters; each place then costs ≈ €12,000/yr to run' },
  { id: 'cuny', name: 'Training colleges (nursing schools, educator colleges, FH)', max: 0.3, step: 0.01, note: 'Each €0.1B adds ≈ 800 training places a year' },
  { id: 'water', name: 'Water mains and sewers (on top of Wiener Wasser\'s plan)', max: 0.3, step: 0.01, note: 'Paid by water and sewer fees, not taxes' },
  { id: 'waste', name: 'Recycling and compost plants', max: 0.15, step: 0.01, note: 'Raises the share of waste collected separately; cuts incineration' },
  { id: 'coast', name: 'Flood and heavy-rain protection (sponge-city streets, Wien river)', max: 0.3, step: 0.01, note: 'The Danube defences held in September 2024; cloudbursts still flood cellars and underpasses' },
  { id: 'cool', name: 'Cooling: trees, cool streets, cooling centres', max: 0.15, step: 0.005, note: 'Heat waves are Vienna\'s deadliest weather; older people in top-floor flats are most at risk' },
  { id: 'fleet', name: 'Electric buses and city fleet', max: 0.2, step: 0.01, note: 'Wiener Linien still runs many diesel buses; refuse trucks are next' },
  { id: 'transit', name: 'Tram and bus capacity: new trams, longer trains, signals', max: 0.6, step: 0.02, note: '903 million passengers in 2025; peak trains on the U6 and U1 are full' },
  { id: 'schools', name: 'New school places', max: 0.5, step: 0.02, note: '≈ €60,000 per place (assumption), open after 12 quarters; needed where the city grows fastest' },
  { id: 'nychahp', name: 'Council housing: heat pumps and district heating', max: 0.4, step: 0.01, note: '≈ €25,000 per flat with wiring and radiators (assumption); many estates still heat with gas' },
  { id: 'citybldg', name: 'City buildings: heat pumps and solar on schools and offices', max: 0.2, step: 0.01, note: 'About 3,000 city buildings; the city wants its own buildings climate-neutral first' },
  { id: 'hunts', name: 'Vienna wholesale market (Inzersdorf): cold storage and logistics', max: 0.06, step: 0.005, note: 'Much of the city\'s fresh produce passes through the Großmarkt Wien' },
  { id: 'hosp', name: 'Hospital beds', max: 0.4, step: 0.01, note: '≈ €1.2M per bed (assumption), open after 12 quarters, built in the area with the fewest beds per person' },
];
const PLAN_START = { cap: Object.fromEntries(CAPITAL.map(c => [c.id, 0])), train: Object.fromEntries(TRAIN.map(t => [t.id, 0])), homeless: 20, bond: 70, audit: 0.01, police: 0, prevent: 0 };

// ===== RNG =====
function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }

// ===== INITIAL STATE =====
// city unemployment rate at the start (AMS, latest month), as a share
function U0() { return LV('city.unemp', 11.6) / 100; }
function newGame(opts = {}) {
  const sectors = {}; SECTORS.forEach(x => sectors[x.id] = x.jobs * 1000);
  const s = {
    v: 1, city: 'vienna', mode: opts.mode || 'real', seed: opts.seed || 20270101, t: 0, year: 2027, q: 1,
    A: A0(),
    pop: POP0, popGrowth: 0,
    age: { k04: 103000, k517: 255000, a1864: 1330000, s65: 352000 },
    bor: BOROUGHS.map(b => ({ id: b.id, pop: b.pop * POP0 / 2028289, units: b.units, pov: b.pov, unemp: b.unemp, pubUnits: 0, stores: 0, w: 1 })),
    h: { units: UNITS0, shortage: SHORT0, vacancy: 2.5, rentIdx: 100, nychaCond: 55, nychaUnits: 220000, social: 0, stabCond: 60,
      pipePriv: [], pipePub: [], cost: 300000, costIdx: 1, shelter: SHELT0, street: 1000, done: 0, pubDone: 0 },
    f: { insec: INSEC0, stores: 0, storePipe: [], priv: 1, black: 0, shortage: 0 },
    e: { peak: 1750, firm: 2300, gwh: GWH0, storage: 0, solar: 0, wind: 0, eff: 0, pipe: [], price: 100, ghg: 4.0, conEdQ: -1, conEdOwned: false, cleanShare: 0.35 },
    tr: { rides: RIDES0 },
    lab: { sectors, unemployed: Math.round(LF0 * U0()), lf: LF0, trainees: [], jg: 0, morale: 1, lfpBoost: 0 },
    hl: { life: 81.0 },
    ed: { teacherGap: 800, enroll: ENROLL0 },
    cc: { seats: 62000, newSeats: 0, pipe: [], workersGap: 0 },   // places for children under 5 (model estimate; 5-year-olds hold most of the rest of Vienna's ~95,000 places)
    cu: { enroll: 30000, capInv: 0 },
    el: { aides: 30000 },
    wt: { mgd: LV('city.water', 380), cond: 55, breaks: 600, bill: 450 },
    ws: { divert: 33, inv: 0, tons: 1.0 },
    sf: { shoot: LV('city.viol', 31000), officers: 7000 },
    js: jsInit(),
    cx: null,
    el2029: null, lost: false, cn: null, decQ: [], op: null, al: null, mta: null, ice: null, news: null, rgb: null, bud: null, of: null, sb: null, fed: null, hr: null,
    ec: { top: 100, climate: 100, gcp: 120, exportsB: 0, importsB: 0 },
    b: { rev: 20.78, exp: 20.78, newDebt: 0, debtService: 0, deficit: 0, streak: 0, fcb: false, headroom: 8, payGo: 0, savings: 0, reserves: 0.8, draw: 0, debt: 17.0, netBorrow: 1.46 },
    support: 50, legal: 0, info: 0.55, methodQ: 0,
    pol: Object.fromEntries(LAWS.map(l => [l.id, l.opts[0].id])),
    pending: {}, active: {},
    plan: JSON.parse(JSON.stringify(PLAN_START)),
    goals: { shortage: 20000, shelter: 4000, insec: 4, margin: 150, ghg: 27.5, unemp: 9, life: 81.6, support: 50, care: 98 },
    scen: [], log: [], hist: [], lastReport: null,
    tax: JSON.parse(JSON.stringify(TAX0)), taxPending: null, k: {},
    fin: { notch: 0, outlook: 0, badQ: 0, goodQ: 0, macro: 0, recession: 0, pensionAdj: 0, wtr: 0 },
    un: { civ: 3, uni: 3, done: {} }, decision: null,
    clim: { protect: 0, cool: 0, heat: 150, floodLoss: 0 },
    reg: { moved: 0, commuters: 300000 },
    d: deepInit(),
    cb: cbInit(),
    oc: ocInit(), ex: { pend: {}, opt: {}, repay: 0, rushQ: 0, rushTot: 0, repaid: 0 },
    ld: ldInit(), rd: null, sc: scInit(), hp: null, fl: flInit(),
  };
  // in force at the start: subsidised-housing zoning (2019); council rents rise with the legal cap
  s.pol.antidisp = 'ad1'; progOf(s); tpOf(s); snapOf(s); rgbOf(s); ofOf(s); sbOf(s); fedOf(s); hrOf(s); budOf(s); opOf(s); alOf(s); mtaOf(s); iceOf(s); newsOf(s);
  s.k.pol0 = { ...s.pol };
  s.k.pov0 = cityPov(s);
  s.k.emp0 = s.lab.lf - s.lab.unemployed;
  s.k.pit0 = 1;
  s.h.pipeAppr = []; s.h.rentPolicy = 0; s.h.propPass = 0;
  // homes under construction: completions fall as the 2023–25 permit slump works through (5,772 permits in 2025)
  for (let i = 0; i < 8; i++) s.h.pipePriv.push({ q: i + 1, n: i < 4 ? 2200 : 1500 });
  s.ec.gcp = calcGCP(s) * (s.d ? s.d.prodMul || 1 : 1); s.ec.gcp0 = s.ec.gcp;
  const ex = calcTrade(s); s.ec.exportsB = ex.exp; s.ec.importsB = ex.exp; s.ec.imp0 = ex.exp; s.ec.pop0 = s.pop;
  s.cx = cityInit(s);
  s.hp = hpInit();
  s.rd = { veh: ROAD0.veh, toll: 0, rev: 0, speed: 1, susp: 0, cit: 0 };
  record(s);
  return s;
}

function optOf(s, lawId) { const law = LAWS.find(l => l.id === lawId); return law.opts.find(o => o.id === s.pol[lawId]) || law.opts[0]; }
function fxAll(s) {
  const fx = { privBuild: 1, rentG: 0, climate: 0, flight: 0, support: 0, op: 0, legal: 0, maint: 0, costMult: 1, energyCost: 1, privFood: 0, foodPrice: 0, black: 0, rides: 0, life: 0, healthNeed: 0, morale: 0, pit: 0, biz: 0, prop: 0, info: 0.55, noise: 1, lag: 0, storesCap: 0, crime: 0, lowlevel: 0, trust: 0, prevent: 0, police: 0, od: 0, jail: 0, evict: 0, aideGrow: 0, cunyCap: 0 };
  const flags = {};
  LAWS.forEach(l => {
    const o = optOf(s, l.id); const e = o.fx || {};
    for (const k in e) {
      const v = e[k];
      if (typeof v === 'boolean') { flags[k] = v; continue; }
      if (k === 'privBuild' || k === 'costMult' || k === 'energyCost') fx[k] *= v;
      else if (k === 'info' || k === 'noise' || k === 'storesCap') fx[k] = v;
      else if (k === 'capex' || k === 'infoRamp') continue;
      else fx[k] = (fx[k] || 0) + v;
    }
  });
  return { fx, flags };
}

function calcGCP(s) { let g = 0; SECTORS.forEach(x => g += s.lab.sectors[x.id] / 1000 * x.prod); return (g / 1000 + 2 * s.h.rentIdx / 100) * s.lab.morale; }
function calcTrade(s) { let e = 0; SECTORS.forEach(x => e += s.lab.sectors[x.id] / 1000 * x.prod * x.exp); return { exp: e / 1000 * s.lab.morale }; }
function careNeed(s, flags) { return s.age.k04 * (flags.universal ? 0.78 : s.A.careTake); }
function trainCap(s, fx) { return 8000 + s.cu.capInv * 8000 + (fx.cunyCap || 0); }
function voteShare(s) { if (!s.op) return V0 + (s.support - 50) * 0.6; return OPGf().reduce((a, g) => a + g.w * groupShare(s, g), 0); }
const RATINGS = ['AAA', 'AA+', 'AA', 'AA−', 'A+', 'A', 'A−', 'BBB+', 'BBB', 'BBB−', 'BB+'];
function ratingName(n) { return RATINGS[Math.max(0, Math.min(RATINGS.length - 1, 1 + n))] + ' (rating scale)'; }
function applyDecision(s, id, optId) {
  const D = s.decision;
  if (D && D.kind) { if (D.kind === 'budget') budDecide(s, optId); else if (D.kind === 'fed') fedDecide(s, D.id, optId); else if (D.kind === 'albany') alDecide(s, D.id, optId); else if (D.kind === 'snap') snapDecide(s, optId); nextDecision(s); return; }
  const c = CONTRACTS.find(x => x.id === id), o = RAISE_OPTS.find(x => x.id === optId) || RAISE_OPTS[1];
  s.un.done[id] = o.r;
  if (c.uniformed) s.un.uni = o.r; else if (id === 'dc37') s.un.civ = o.r; else s.un.civ = (s.un.civ * 0.6 + o.r * 0.4) / 1;
  if (o.r < 3) { s.lab.morale -= 0.01; s.fin.wtr = 4; s.support -= 1.5; }
  if (o.r > 3) { s.lab.morale += 0.006; s.support += 1; }
  nextDecision(s);
}

// ===== REAL-WORLD MACHINERY (see data/updates.json) =====
// ---- decisions that wait for the player: pay talks, coalition budget talks, disputes with the federal government ----
function pushDecision(s, d) { if (!s.decision) s.decision = d; else (s.decQ || (s.decQ = [])).push(d); }
function nextDecision(s) { s.decision = (s.decQ && s.decQ.length) ? s.decQ.shift() : null; }

// ---- council-housing rents: Wiener Wohnen decides each spring, new rents from April ----
// the federal rent brake caps regulated rents: +1% in 2026, +2% in 2027, then half of inflation above 3% (≈2.5% assumed)
function rentCap(y) { return y <= 2026 ? 1 : y === 2027 ? 2 : 2.5; }
function rgbOf(s) { if (!s.rgb) { const f = s.pol.housing === 'h1'; s.rgb = { want: f ? 'h1' : 'h0', next: null, frz: f ? 1 : 0, log: [] }; } return s.rgb; }
function rgbChance(s) { const g = rgbOf(s); return Math.max(0.25, Math.min(0.95, 0.92 - Math.max(0, g.frz - 1) * 0.15 - grudgeOf(s) * 1.5 - Math.max(0, 50 - s.support) * 0.01)); }
function rgbVote(s, rep, ev, R, sandbox) {
  const g = rgbOf(s); if (s.pol.housing !== 'h0' && s.pol.housing !== 'h1') return;
  const cap = rentCap(s.year);
  if (g.want === 'h1') {
    const p = sandbox ? 1 : rgbChance(s), pass = ev ? R() < p : p >= 0.5;
    g.next = pass ? 'h1' : 'h0'; g.log.push({ y: s.year, r: pass ? 0 : cap });
    rep.events.push(pass ? { k: 'good', t: 'Council-housing rents frozen again', d: `Wiener Wohnen keeps rents at last year's level from April ${s.year}. NEOS warn that the repair backlog grows; each extra year makes the next freeze harder.` }
      : { k: 'bad', t: 'Coalition partner blocks another rent freeze', d: `NEOS tie their budget votes to rent income for repairs: council-housing rents rise by the legal maximum (${cap}%) from April ${s.year}. You can try again next spring.` });
  } else {
    g.next = 'h0'; g.log.push({ y: s.year, r: cap });
    if (s.pol.housing === 'h1') rep.events.push({ k: 'warn', t: 'Council-housing rents rise', d: `Rents in about 220,000 council flats rise by ${cap}% from April ${s.year}, the most the federal rent brake allows.` });
  }
}
function rgbLeases(s) { const g = rgbOf(s); if (g.next && (s.pol.housing === 'h0' || s.pol.housing === 'h1')) { s.pol.housing = g.next; g.frz = g.next === 'h1' ? g.frz + 1 : 0; } g.next = null; }

// ---- the city budget year: draft in autumn, City Council vote in December, calendar fiscal year ----
const BUD_OPTS = [
  { id: 'full', label: 'Give NEOS and the districts their list', d: 'Smaller kindergarten groups, school support staff and district projects. Costs the full amount for one year; the coalition is calmer.' },
  { id: 'half', label: 'Meet them halfway', d: 'The usual outcome: about half the list, agreed before the December vote.' },
  { id: 'none', label: 'Hold the line', d: 'No additions. Saves the money; NEOS dig in and the coalition strains.' },
];
function budOf(s) { if (!s.bud) s.bud = { ask: 0, deal: null, fy: 0, cost: 0 }; return s.bud; }
function budCost(s) { const b = s.bud; if (!b || !b.fy) return 0; return s.year === b.fy ? b.cost : 0; }
function budAsk(s) { return Math.round((0.12 + Math.max(0, 50 - s.support) * 0.004 + grudgeOf(s) * 0.8) * 100) / 100; }
function budDecide(s, oid) {
  const b = budOf(s), ask = b.ask || budAsk(s);
  b.deal = oid; b.fy = s.year + 1; b.cost = oid === 'full' ? ask : oid === 'half' ? ask / 2 : 0;
  const c = cnOf(s);
  if (oid === 'full') { s.support += 0.5; c.grudge = Math.max(0, c.grudge - 0.03); }
  if (oid === 'none') { s.support -= 0.5; c.grudge += 0.05; }
}

// ---- short-term rentals: flats on tourist platforms and how many come back to long-term tenants ----
const OF0 = { list: 9000, back: 750, vac: 0, levy: 0 };   // whole flats listed (assumption); flats a quarter returned by a ban after a two-year lag
function ofOf(s) { if (!s.of) s.of = { list: OF0.list, vac: 0, val: 1, ass: 1, rw: 0, conv: [], convDone: 0, lost: 0 }; return s.of; }
function ofStep(s, rep, ev, R, sandbox) {
  const O = ofOf(s);
  const n = s.pol.office === 'of1' ? OF0.back : s.pol.office === 'of2' ? OF0.back / 3 : 0;
  const can = Math.max(0, O.list - O.convDone - O.conv.reduce((a, x) => a + x.n, 0) - 2500);
  const add = Math.min(n, can);
  if (add > 0) { O.conv.push({ q: s.t + 8, n: add }); s.h.pipePriv.push({ q: s.t + 8, n: add }); }
  O.conv = O.conv.filter(x => { if (x.q <= s.t) { O.convDone += x.n; return false; } return true; });
  O.listNow = Math.max(2500, O.list - O.convDone);
  return 1;
}

// ---- empty ground-floor shops by area group; displacement tools ----
const SB0 = { MN: 5.5, BK: 7.5, QN: 5.0, BX: 8.0, SI: 6.0 };   // model estimates, Vienna retail vacancy about 6–7%
const SB_W = { MN: 0.3, BK: 0.2, QN: 0.17, BX: 0.23, SI: 0.1 };
function sbOf(s) { if (!s.sb) s.sb = { bor: { ...SB0 }, city: 6.5 }; return s.sb; }
function sbStep(s, ur) {
  const S0 = sbOf(s), X = s.cx, Bz = X && X.biz;
  const comP = Bz ? (Bz.com / (100 * Math.pow(1.025, s.t / 4)) - 1) * 20 : 0;
  const churn = Bz ? (Bz.close - Bz.open) / 1200 * 4 : 0;
  const pol = (s.pol.shops === 'sh1' ? -1.0 : s.pol.shops === 'sh2' ? -0.8 : 0) * Math.min(1, (s.active[s.pol.shops] || 0) / 6);
  let tot = 0;
  Object.keys(SB0).forEach(b => {
    const cds = X && X.cd ? Object.values(X.cd).filter(d => d.b === b) : [];
    const rg = cds.length ? cds.reduce((a, d) => a + d.rentG, 0) / cds.length : 3;
    const t = SB0[b] + comP + churn + Math.max(0, rg - 3) * 0.15 + (ur - U0()) * 40 + pol;
    S0.bor[b] += (Math.max(2, Math.min(25, t)) - S0.bor[b]) * 0.2; tot += S0.bor[b] * SB_W[b];
  });
  S0.city = tot;
}
function copaOn(s) { return (s.pol.antidisp === 'ad1' || s.pol.antidisp === 'ad2') && s.t >= 0; }

// ---- the federal government: money the city depends on, and disputes over it ----
const FED0 = { aid: 1.5 };
const FED_THREATS = [
  { id: 'stab', src: 'stabpakt', amt: 0.15, when: s => (s.b.netBorrow || 0) > 1.6, t: 'Stability pact: a penalty for Vienna\'s deficit',
    d: 'Under the 2025 Austrian Stability Pact the city has agreed a deficit path. The Finance Ministry says Vienna is over it and claims a penalty of about €0.15B a year until the deficit falls.',
    comply: 'Cut capital spending by a fifth', complyD: 'Projects in the Plan slow down and the ministry drops the claim. Builders and districts complain.',
    complyFx: s => { Object.keys(s.plan.cap).forEach(k => s.plan.cap[k] = Math.round(s.plan.cap[k] * 0.8 * 1000) / 1000); s.support -= 1; } },
  { id: 'gast', src: 'wigev', amt: 0.2, when: s => true, t: 'Dispute over patients from Lower Austria',
    d: 'About one in five patients in Vienna\'s city hospitals comes from outside Vienna. The federal health money does not cover the cost, and Lower Austria refuses to pay more. About €0.2B a year is at stake.',
    comply: 'Keep treating them as before', complyD: 'No limits on patients from outside Vienna; waiting lists stay long and the city keeps paying.',
    complyFx: s => { s.support -= 0.5; } },
  { id: 'integ', src: 'shPlan', amt: 0.1, when: s => s.pol.immig !== 'im2', t: 'Federal integration money with conditions',
    d: 'The federal government ties integration and kindergarten money (the 15a agreement) to stricter rules: compulsory German at kindergarten, values courses and sanctions. About €0.1B a year for Vienna is at stake.',
    comply: 'Accept the federal rules', complyD: 'The money flows. Greens and social workers object to the sanctions.',
    complyFx: s => { s.support -= 0.5; if (s.js) s.js.trust = (s.js.trust || 0) - 0.02; } },
  { id: 'hud', src: 'wohnfonds', amt: 0.1, when: s => s.pol.housing === 'h3' || s.pol.housing === 'h4' || s.pol.antidisp === 'ad2', t: 'Federal housing money in doubt',
    d: 'ÖVP ministers say the federal housing package will not pay for the city buying up private buildings. About €0.1B a year is at stake.',
    comply: 'Pause the purchases', complyD: 'Purchases stop; the federal money flows.',
    complyFx: s => { if (s.pol.housing === 'h3' || s.pol.housing === 'h4') s.pol.housing = 'h0'; if (s.pol.antidisp === 'ad2') s.pol.antidisp = 'ad1'; s.support -= 1; } },
];
const FED_OPTS = [
  { id: 'sue', label: 'Take it to the Constitutional Court', d: 'The money is frozen while the case runs (about a year). The court settles disputes between the federal state and the states; if Vienna wins, the money comes back.' },
  { id: 'pay', label: 'Refuse and cover the gap', d: 'Keep the policy and pay from the city budget. No court risk, no political cost, but the money is gone.' },
  { id: 'comply', label: 'Give in', d: '' },
];
function fedOf(s) { if (!s.fed) s.fed = { host: 0.5, held: 0, cases: [], seen: {}, won: 0, lostB: 0, after28: false }; return s.fed; }
function fedHeld(s) { return s.fed ? s.fed.held : 0; }
function fedStep(s, rep, ev, R, sandbox) {
  const F = fedOf(s);
  // the Nationalrat election due in autumn 2029 may change the federal government; nobody can know which way
  if (s.year === 2029 && s.q === 4 && !F.after28) { F.after28 = true; if (ev && !sandbox) { const calm = R() < 0.5; F.host = calm ? 0.3 : Math.min(1, F.host + 0.3); rep.events.push({ k: calm ? 'good' : 'warn', t: calm ? 'A federal government that talks to Vienna' : 'A federal government hostile to Vienna', d: calm ? 'After the Nationalrat election the new federal coalition is ready to settle disputes with the city.' : 'After the Nationalrat election the new federal government campaigns against "red Vienna" and tightens money and rules for the city.' }); } }
  F.cases = F.cases.filter(c => {
    if (c.q > s.t) return true;
    const win = ev ? R() < c.p : c.p >= 0.5;
    if (win) { F.held = Math.max(0, F.held - c.amt); F.won++; F.host = Math.min(1, F.host + 0.05); rep.events.push({ k: 'good', t: 'Constitutional Court sides with Vienna', d: `The court ruled for the city on "${c.name}". About €${c.amt.toFixed(2)}B a year flows again.` }); }
    else { F.lostB += c.amt; rep.events.push({ k: 'bad', t: 'Vienna loses at the Constitutional Court', d: `The court upheld the federal position on "${c.name}". The city now covers about €${c.amt.toFixed(2)}B a year itself.` }); }
    return false;
  });
  if (F.host < 0.35) F.held = Math.max(0, F.held - 0.02);
  if (!ev || sandbox || s.lost || s.decision && s.decision.kind === 'fed') return;
  const pool = FED_THREATS.filter(x => !F.seen[x.id] && x.when(s));
  const trig = pool.filter(x => x.id !== 'gast').length;
  if (!pool.length || R() > 0.03 + F.host * 0.06 + trig * 0.04) return;
  const x = pool[Math.floor(R() * pool.length)]; F.seen[x.id] = s.t;
  pushDecision(s, { kind: 'fed', id: x.id, def: 'pay', t: x.t, d: x.d, chip: 'Federal government', why: 'Money from the federal level is at stake. Decide how the city answers.', btn: 'Answer the federal government', dflt: 'If you do not decide, the city refuses and covers the gap.',
    opts: FED_OPTS.map(o => o.id === 'comply' ? { id: 'comply', label: x.comply, d: x.complyD } : o), src: x.src });
}
function fedDecide(s, id, oid) {
  const F = fedOf(s), x = FED_THREATS.find(q => q.id === id); if (!x) return;
  if (oid === 'comply') { x.complyFx(s); F.host = Math.max(0, F.host - 0.1); return; }
  F.held += x.amt;
  if (oid === 'sue') { s.legal += 3; F.cases.push({ id, name: x.t, amt: x.amt, q: s.t + 4, p: x.id === 'integ' ? 0.55 : 0.45 }); }
}

// ---- city hiring: vacancies, attrition and new programmes' staff ----
// perB: city jobs per €1B of new programme spending (model assumption: about half the money pays city staff at ~€80k with social charges; the rest goes to contractors)
const HR0 = { auth: 66000, filled: 63500, perB: 6000, pay: 80000 };
function hrOf(s) { if (!s.hr) s.hr = { auth: HR0.auth, filled: HR0.filled, bf: HR0.filled, need: 0 }; return s.hr; }
function hrStep(s, fx) {
  const h = hrOf(s), L = s.lab, ur = L.unemployed / L.lf;
  const pol = s.pol.hiring || 'hr0';
  const progB = s.b.expParts ? (s.b.expParts['New programmes (laws, care, training)'] || 0) : fx.op;
  h.need = Math.max(0, progB - (pol === 'hr1' ? 0.05 : 0)) * HR0.perB;
  h.auth = HR0.auth + h.need;
  const att = h.filled * 0.07 / 4, attB = h.bf * 0.07 / 4;
  const capBase = 250 * (1 + (s.un.civ - 3) * 0.05 + (ur - U0()) * 2);
  const gap = h.auth * 0.962 - h.filled, gapB = h.auth * 0.962 - h.bf;
  const hires = pol === 'hr2' ? att * 0.5 : Math.min(Math.max(0, gap) + att, att + capBase * (pol === 'hr1' ? 1.8 : 1));
  const hiresB = Math.min(Math.max(0, gapB) + attB, attB + capBase);
  h.filled += hires - att; h.bf += hiresB - attB;
  h.vac = 1 - h.filled / h.auth;
  h.save = pol === 'hr2' ? Math.max(0, h.bf - h.filled) * HR0.pay / 1e9 : 0;
  return Math.max(0.7, 1 - Math.max(0, h.vac - 0.038) * 2);
}

// ===== WHO SUPPORTS YOU, THE FEDERAL LEVEL, WIENER LINIEN, ASYLUM POLICY, THE NEWS =====
// ---- the SPÖ vote by area group and tenure ----
const V0 = 39.4, VWIN = 32;   // SPÖ share in April 2025; below ~32% a coalition without the SPÖ becomes possible (model assumption)
const OP_BOR = ['MN', 'BK', 'QN', 'BX', 'SI'];
// 2025 City Council election, SPÖ share by area group (pop-weighted from district results)
const OP_BASE = { MN: 38.6, BK: 37.4, QN: 41.4, BX: 42.1, SI: 38.1 };
const OP_K = 8, OP_OWNTURN = 1.2; // renters vote ~8 points more SPÖ than owners; owners turn out more (model assumptions)
const OP_TILT = {
  h1: { r: 2, o: -1 }, h2: { r: 3, o: -4 }, h3: { r: 2, o: -4 }, h4: { r: 1, o: -8 }, ad0: { r: -1, o: 1 }, ad2: { r: 1, o: -1 }, l1: { o: -2, QN: -1 },
  t1: { r: 2, o: 1 }, t2: { r: 2 }, mt1: { BX: 1, QN: 1 }, mt2: { r: 1 }, e1: { r: 1, o: 1 }, e2: { r: 1, o: 1 },
  z2: { BX: 2, QN: 2, MN: -1 }, z3: { MN: 1, BK: 1 }, f1: { r: 1, BX: 1 }, f2: { r: 1 }, c1: { r: 1, o: 1 },
  im1: { MN: 1, BK: 1, BX: -1, QN: -1 }, im2: { BX: 2, QN: 2, MN: -2, BK: -1 }, of1: { MN: 1 }, sh1: { MN: 1, o: -1 }, lu1: { o: -2, QN: -2, SI: -1 }, g2: { o: -2, QN: -2 },
  r1: { MN: 1, QN: -1, o: -1 }, r2: { o: -3, QN: -3, BX: -2 }, r3: { QN: 1, o: 1, MN: -1 }, st2: { QN: -1, o: -1, MN: 1 },
};
function opGroups() { const g = []; OP_BOR.forEach(b => { const own = TEN.own[b], pop = BOROUGHS.find(x => x.id === b).pop; g.push({ id: b + 'r', b, t: 'r', w: pop * (1 - own), base: OP_BASE[b] + OP_K * own }); g.push({ id: b + 'o', b, t: 'o', w: pop * own * OP_OWNTURN, base: OP_BASE[b] - OP_K * (1 - own) }); }); const tw = g.reduce((a, x) => a + x.w, 0), avg = g.reduce((a, x) => a + x.w * x.base, 0) / tw; g.forEach(x => { x.base += V0 - avg; x.w /= tw; }); return g; }
let OPG_ = null;
function OPGf() { return OPG_ || (OPG_ = opGroups()); }
function opOf(s) { if (!s.op) { s.op = { off: {}, t0: {} }; OPGf().forEach(g => { s.op.off[g.id] = g.base - V0; s.op.t0[g.id] = opTilt(s, g); }); } return s.op; }
function opTilt(s, g) { let v = 0; LAWS.forEach(l => { const t = OP_TILT[s.pol[l.id]]; if (!t) return; v += (t[g.t] || 0) + (t[g.b] || 0); }); return v; }
function opStep(s) {
  const O = opOf(s), X = s.cx, park = s.tax.prop[0] / TAX0.prop[0] - 1, fees = s.tax.prop[1] / TAX0.prop[1] - 1;
  OPGf().forEach(g => {
    let out = 0;
    if (g.t === 'r') out -= ((s.h.rentG || 3) - 3) * 1.0;
    out -= fees * 20 + park * (g.b === 'QN' || g.b === 'BX' ? 10 : 5);
    if (X && X.cd) { const cds = Object.values(X.cd).filter(d => d.b === g.b); if (cds.length) { const cr = cds.reduce((a, d) => a + d.crime / d.crime0, 0) / cds.length; out -= (cr - 1) * 20; } }
    if (s.sb) out -= (s.sb.bor[g.b] - SB0[g.b]) * 0.5;
    const bo = s.bor.find(b => b.id === g.b); if (bo) out += Math.min(4, (bo.pubUnits / bo.pop) * 400);
    out += (O.bump && O.bump[g.b]) || 0;
    // policies in force at the start are already in the 2025 numbers
    const tgt = Math.max(-30, Math.min(30, g.base - V0 + opTilt(s, g) - ((O.t0 && O.t0[g.id]) || 0) + out));
    O.off[g.id] += (tgt - O.off[g.id]) * 0.25;
  });
  if (O.bump) { for (const k in O.bump) O.bump[k] *= 0.7; }
}
function groupShare(s, g) { return Math.max(3, Math.min(97, voteShare0(s) + opOf(s).off[g.id])); }
function voteShare0(s) { return V0 + (s.support - 50) * 0.6; }
function borSupport(s, b) { const gs = OPGf().filter(g => g.b === b), w = gs.reduce((a, g) => a + g.w, 0); return gs.reduce((a, g) => a + g.w * groupShare(s, g), 0) / w; }
const BLOC_W = { prog: { BXr: 0.3, QNr: 0.25, BKr: 0.2, MNr: 0.15, SIr: 0.1 }, main: { MNr: 0.5, BKr: 0.3, MNo: 0.2 }, cs: { MNo: 0.3, QNo: 0.3, SIo: 0.2, BKo: 0.2 }, opp: { QNo: 0.3, BXr: 0.4, SIr: 0.3 } };
function blocShift(s, bloc) { const O = opOf(s), W = BLOC_W[bloc] || {}; let v = 0; for (const id in W) { const g = OPGf().find(x => x.id === id); v += W[id] * (O.off[id] - (g.base - V0)); } return v; }

// ---- the federal level: parliament and the ÖVP-led government ----
// Since March 2025 Austria is governed by ÖVP, SPÖ and NEOS (Chancellor Christian Stocker, ÖVP). Federal law needs the coalition's majority in the Nationalrat.
const AL_P = { // how likely each actor is to back a request: [Nationalrat majority, federal government]
  tax: [0.35, 0.08], commuter: [0.3, 0.12], h2: [0.35, 0.12], l1: [0.3, 0.2], m2: [0.3, 0.1], f3: [0.3, 0.1], x1: [0.3, 0.15], x3: [0.2, 0.08], v3: [0.2, 0.08], w2: [0.2, 0.05], j2: [0.1, 0.02],
  r1: [0.75, 0.6], r2: [0.25, 0.1], z2: [0.7, 0.45], im2: [0.65, 0.75], sh1: [0.3, 0.12], sh2: [0.3, 0.2],
};
function alOf(s) { if (!s.al) s.al = { gov: 0.5, leg: 0.6, inBud: {}, govName: 'Chancellor Stocker', deals: 0, gov2030: false }; return s.al; }
function alParts(s, key) { const A = alOf(s), p = AL_P[key] || [0.5, 0.4]; const L = Math.max(0.05, Math.min(0.98, p[0] + (s.support - 50) / 200 + (A.leg - 0.6) * 0.5)); const G = A.inBud[key] ? 0.95 : Math.max(0.03, Math.min(0.95, p[1] * (0.6 + A.gov * 0.6) + (s.support - 50) / 300)); return { L, G }; }
function alChance(s, key, sess) { const { L, G } = alParts(s, key); return Math.max(0, sess * (s.A.albany ?? 0.15) * L * G / 0.33); }
function alStep(s, rep, ev, R, sandbox) {
  const A = alOf(s);
  if (s.q === 4 && !sandbox) { // the federal budget and work programme are settled each autumn
    A.inBud = {};
    const items = Object.keys(s.pending).map(l => s.pending[l]).concat(s.taxPending ? ['tax'] : []);
    items.forEach(k => { const p = AL_P[k] || [0.5, 0.4]; if ((ev ? R() : 0.5) < p[1] * A.gov) { A.inBud[k] = true; rep.events.push({ k: 'good', t: 'The federal government takes up your request', d: `The coalition's work programme now includes "${k === 'tax' ? 'your tax package' : optName(LAWS.find(l => l.opts.some(o => o.id === k)).id, k)}". With the government on board, the Nationalrat usually follows within months.` }); } });
  }
  if (s.support > 55) A.leg = Math.min(0.95, A.leg + 0.01); if (s.support < 42) A.leg = Math.max(0.3, A.leg - 0.01);
  A.gov += (0.5 - A.gov) * 0.03;
  // Nationalrat election due by autumn 2029
  if (s.year === 2029 && s.q === 4 && !A.gov2030 && ev && !sandbox) { A.gov2030 = true; const g = 0.15 + R() * 0.6; A.gov = g; A.leg = Math.max(0.3, Math.min(0.9, g + 0.1)); A.govName = 'the new federal government'; rep.events.push({ k: g > 0.45 ? 'good' : 'warn', t: 'Austria elects a new Nationalrat', d: `The autumn 2029 election brings a federal government that is ${g > 0.55 ? 'willing to work with Vienna' : g > 0.35 ? 'cautious about Vienna\'s requests' : 'openly hostile to Vienna\'s agenda'}.` }); }
}
function alBlocked(s, key, ev, R) { // parliament would pass it, the ÖVP side of the government holds out: it offers a deal
  const A = alOf(s); if (s.decision || !ev) return;
  pushDecision(s, { kind: 'albany', id: key, def: 'wait', t: 'The federal government offers a deal', d: `SPÖ and NEOS ministers would pass "${key === 'tax' ? 'your tax package' : optName(LAWS.find(l => l.opts.some(o => o.id === key)).id, key)}", but ${A.govName === 'Chancellor Stocker' ? 'the ÖVP' : A.govName} will only agree if Vienna backs its own priorities in return, such as tougher minimum-income rules for newcomers. Your supporters will not like the trade.`, chip: 'Federal deal', why: 'The federal government is waiting for an answer.', btn: 'Answer the federal government', dflt: 'If you do not decide, the request waits.',
    opts: [{ id: 'trade', label: 'Take the deal', d: 'The request becomes law now. Renters and left-leaning voters lose some faith in you.' }, { id: 'wait', label: 'Keep pushing', d: 'The request stays on the table; try again later.' }, { id: 'drop', label: 'Withdraw the request', d: 'Take it off the table and keep good relations with the federal government.' }], src: 'shPlan' });
}
function alDecide(s, key, oid) {
  const A = alOf(s);
  if (oid === 'trade') { if (key === 'tax' && s.taxPending) { const tp = s.taxPending; TAXDEF.filter(d => d.who === 'albany').forEach(d => { if (d.i != null) s.tax[d.g][d.i] = tp.tx[d.g][d.i]; else s.tax[d.g] = tp.tx[d.g]; }); s.taxPending = null; } else { const lid = Object.keys(s.pending).find(l => s.pending[l] === key); if (lid) { s.pol[lid] = key; delete s.pending[lid]; } } A.gov = Math.min(1, A.gov + 0.15); A.deals++; s.support -= 1; const O = opOf(s); OPGf().filter(g => g.t === 'r').forEach(g => O.off[g.id] -= 1.5); }
  if (oid === 'drop') { if (key === 'tax') s.taxPending = null; else { const lid = Object.keys(s.pending).find(l => s.pending[l] === key); if (lid) delete s.pending[lid]; } A.gov = Math.min(1, A.gov + 0.05); }
}

// ---- Wiener Linien: a city company; the city covers its operating loss ----
const MTA_GAP = { 2027: 0, 2028: 0, 2029: 0, 2030: 0, 2031: 0 };
function mtaOf(s) { if (!s.mta) s.mta = { gap: 0, fare: 467, cut: 0, hikes: {} }; return s.mta; }
function mtaStep(s, fx, rep, ev, R, sandbox) {
  const M = mtaOf(s), squeeze = s.fin && (s.fin.badQ || 0) >= 4;
  M.gap = 0;
  if (squeeze && ev && !sandbox && R() < 0.15 && M.cut < 0.03) { M.cut += 0.01; rep.events.push({ k: 'bad', t: 'Wiener Linien thins out evening service', d: 'With the city budget under pressure, Wiener Linien runs trams and buses less often in the evenings and on weekends. Riders in the outer districts feel it first.' }); }
  M.cut *= 0.95;
  fx.rides = (fx.rides || 0) - M.cut;
}

// ---- federal asylum and residence policy and the city's workforce ----
// share of workers born abroad by sector (model estimate for Vienna): construction, hotels and restaurants, cleaning and care depend most on them
const ICE_SH = { constr: 0.55, leis: 0.55, other: 0.5, health: 0.4, retail: 0.4, trans: 0.5 };
function iceOf(s) { if (!s.ice) s.ice = { int: 0.6, fear: 0.6, m: {}, surge: 0 }; return s.ice; }
function iceStep(s, rep, ev, R, sandbox) {
  const I = iceOf(s), host = s.fed ? s.fed.host : 0.5;
  if (I.surge > 0) I.surge--;
  if (ev && !sandbox && !I.surge && R() < 0.02 + host * 0.04) { I.surge = 2; rep.events.push({ k: 'warn', t: 'Federal government tightens residence rules', d: 'New federal rules make work permits and family reunification harder for a while. Care homes, building sites and restaurants struggle to fill jobs.' }); }
  const tgt = Math.min(1, host * 0.8 + 0.2 + (I.surge ? 0.3 : 0));
  I.int += (tgt - I.int) * 0.3;
  I.fear = I.int * (s.pol.immig === 'im1' ? 0.85 : 1);
  const L = s.lab.sectors;
  Object.keys(ICE_SH).forEach(k => { const mNew = 1 - (I.fear - 0.6) * ICE_SH[k] * 0.04, mOld = I.m[k] || 1; L[k] *= mNew / mOld; I.m[k] = mNew; });
  if (s.el) s.el.aides *= 1 - Math.max(0, I.fear - 0.6) * 0.003;
  return { cost: 1 + (I.fear - 0.6) * 0.03, build: 1 - (I.fear - 0.6) * 0.03 };
}

// ---- the news: bad news travels faster than good ----
function newsOf(s) { if (!s.news) s.news = { feed: [], mood: 0, prevShort: null }; return s.news; }
function newsStep(s, rep, ev, R, sandbox, ctx) {
  const N = newsOf(s); if (!ev || sandbox || s.lost) return;
  const add = (k, t, d, dS, b) => { s.support += dS; N.mood = N.mood * 0.7 + dS; N.feed.unshift({ t: s.t, k, h: t }); if (b) { const O = opOf(s); O.bump = O.bump || {}; O.bump[b] = (O.bump[b] || 0) + dS * 2; } rep.events.push({ k: k === 'good' ? 'good' : 'bad', t, d }); };
  const launched = LAWS.filter(l => s.pol[l.id] !== l.opts[0].id && s.pol[l.id] !== (s.k.pol0 || {})[l.id] && s.active[s.pol[l.id]] === 1).length;
  const weak = (s.hr && s.hr.vac > 0.05) || (ctx.capF < 0.97) || s.info < 0.6;
  if (launched && weak && R() < 0.3 * launched) add('bad', 'A rough launch makes the news', 'A new programme opens with long queues, a broken website and confused staff. The tabloids put the queue on the front page for days.', -1.5);
  else if (R() < 0.07) { const pl = [['BX', 'Reumannplatz'], ['MN', 'Praterstern'], ['BK', 'Yppenplatz'], ['SI', 'Handelskai'], ['QN', 'Floridsdorf station']][Math.floor(R() * 5)]; add('bad', 'A video goes viral', `A knife fight at ${pl[1]} spreads across social media. Violent crime is ${s.js && s.js.viol < 1 ? 'down' : 'not down'} overall, but the clip shapes how people feel.`, -1, pl[0]); }
  const sh = s.h.shortage; if (N.prevShort != null && N.prevShort - sh > 2000 && R() < 0.3) add('good', 'Good news gets a little coverage', 'Reporters notice that the housing shortage is shrinking. The story runs once, on page 12.', 0.5);
  N.prevShort = sh;
  N.feed = N.feed.slice(0, 10);
}

// ===== FOOD, TRANSIT PROJECTS, ENERGY, SOCIAL SERVICES (see data/updates.json) =====
// ---- yearly programmes, €B a year; the money is spent at once, the effect builds up over about a year ----
const PROGRAMS = [
  { id: 'prevhb', g: 'social', name: 'Eviction prevention: FAWOS and emergency rent grants', max: 0.06, step: 0.002, note: 'On top of today\'s eviction prevention. Each €10M a year keeps about 150 people a year out of homeless services (assumption).' },
  { id: 'supp', g: 'social', name: 'Housing First: flats with support', max: 0.15, step: 0.005, note: 'About €200,000 per flat over ten years, support included (assumption). Opens after two years.' },
  { id: 'beds', g: 'social', name: 'Low-threshold night shelters and "Chancenhäuser"', max: 0.05, step: 0.002, note: 'Beds open all year, about €25,000 per bed a year (assumption). The winter package adds about 1,000 places from November to April; they were 95% full in 2026.' },
  { id: 'efood', g: 'food', name: 'Social markets and food banks', max: 0.03, step: 0.001, note: 'Grants to social markets, soup kitchens and the food bank network. Most are run by charities today.' },
  { id: 'ferry', g: 'transit', name: 'WienMobil bikes and sharing in the outer districts', max: 0.02, step: 0.001, note: 'More than 1 million WienMobil bike rentals in 2025. Assumption: about €3 of city money per extra ride.' },
  { id: 'evc', g: 'climate', name: 'Public chargers for electric cars', max: 0.05, step: 0.002, note: 'The city expects to need 25,000–36,000 public charging points by 2040. Assumption: each €10M a year adds 0.1 points a year to the electric share of cars.' },
];
function progOf(s) { if (!s.plan.prog) s.plan.prog = {}; if (!s.pg) s.pg = { r: {}, suppPipe: [], suppDone: 0, beds: 0, ferry: 1.0 }; return s.pg; }
function progAmt(s, id) { return (s.plan.prog && s.plan.prog[id]) || 0; }
function progCost(s) { return PROGRAMS.reduce((a, p) => a + progAmt(s, p.id), 0); }
function progRamp(s, id) { return s.pg ? (s.pg.r[id] || 0) : 0; }
function progStep(s, effK) {
  const G = progOf(s);
  PROGRAMS.forEach(p => { const v = progAmt(s, p.id); G.r[p.id] = (G.r[p.id] || 0) + (v - (G.r[p.id] || 0)) * 0.35; });
  // Housing First: money now, flats two years later
  const units = progAmt(s, 'supp') * 1e9 / 4 / 200000 * (effK || 1);   // ≈5,000 flats per €1B a year
  if (units > 0) G.suppPipe.push({ q: s.t + 8, n: units });
  let opened = 0; G.suppPipe = G.suppPipe.filter(x => { if (x.q <= s.t) { opened += x.n; return false; } return true; });
  G.suppDone += opened;
  G.beds = progRamp(s, 'beds') * 1e9 / 25000;
  G.ferry = 1.0 + progRamp(s, 'ferry') * 1e9 / 3 / 1e6;
  return opened;
}

// ---- new tram and rail lines: the city builds trams itself; U-Bahn and S-Bahn need the federal government's money ----
const TPROJ = [
  { id: 'sbs', name: 'Four new or extended tram lines', who: 'city', city: 0.25, q: 10, p: 0.6, cut: { BX: 0.015, QN: 0.02, BK: 0.005 }, rides: 0.008, ghg: 0.02,
    d: 'Extend the tram network into the districts that grow fastest: new lines in Favoriten, Liesing and Donaustadt. Wiener Linien plans and builds them; the City Council approves the money and the zoning.', prec: 'Real: tram lines 12 and 27 opened in 2025 with 4.6 km of new track.' },
  { id: 'ibx', name: 'U-Bahn stage 2: bring Wienerberg and Hernals forward', who: 'mta', city: 1.2, q: 28, p: 0.35, cut: { BX: 0.02, BK: 0.02 }, rides: 0.012, ghg: 0.05,
    d: 'Stage 2 of U2xU5 (U2 to Wienerberg, U5 to Hernals) was postponed to the mid-2030s to save money. Starting it now needs the federal government\'s half of the cost; the city pays the other half.', prec: 'Real: Wiener Linien postponed stage 2 in 2025; the federal state has paid half of U-Bahn construction since the 1970s.' },
  { id: 'bqx', name: 'More S-Bahn: a 15-minute service on every line', who: 'mta', city: 0.3, q: 20, p: 0.35, cut: { QN: 0.015, BX: 0.01, SI: 0.01 }, rides: 0.006, ghg: 0.02,
    d: 'ÖBB runs the S-Bahn on federal tracks. The city can pay for more trains and new stops, but the federal rail infrastructure plan decides the tracks.', prec: 'The S-Bahn trunk line through the city is being upgraded until about 2030.' },
  { id: 'utica', name: 'U-Bahn study: a line for Floridsdorf and Donaustadt', who: 'city', city: 0.03, q: 10, p: 0.6, study: true, cut: {}, rides: 0, ghg: 0,
    d: 'Pay for the planning of a U-Bahn line linking the two fastest-growing districts across the Danube without going through the centre. A study is all that can happen before 2031; building would take ten years or more.', prec: 'A "U7" between Floridsdorf and Donaustadt has been discussed for decades.' },
];
const TP_BASE = [
  { name: 'U2xU5 stage 1', d: 'U2 to Matzleinsdorfer Platz and U5 from Karlsplatz to Frankhplatz, both opening in 2030. More than €2.1B; the federal state pays half.' },
  { name: 'Tram lines 12 and 27', d: 'Opened in 2025: new links in Brigittenau, Leopoldstadt and Donaustadt.' },
];
function tpOf(s) { if (!s.tp) s.tp = { st: {}, cut: { MN: 0, BX: 0, BK: 0, QN: 0, SI: 0 }, rides: 0, ghg: 0, cost: 0 }; return s.tp; }
function tpPropose(s, id) { const T = tpOf(s), x = TPROJ.find(p => p.id === id); if (!x || T.st[id]) return false; T.st[id] = { st: 'asked', t: s.t, left: x.q, slip: 0 }; return true; }
function tpChance(s, x) {
  if (s.mode === 'sandbox') return 1;
  const A = s.al || { gov: 0.5 };
  return x.who === 'mta' ? Math.min(0.9, x.p * (A.gov / 0.5)) : Math.min(0.9, x.p * (1 + ((s.support || 50) - 50) / 50));
}
function tpStep(s, rep, ev, R) {
  const T = tpOf(s); T.cost = 0;
  TPROJ.forEach(x => {
    const P = T.st[x.id]; if (!P) return;
    if (P.st === 'asked') {
      const roll = ev ? R() : 0.5;
      if (roll < tpChance(s, x)) { P.st = 'building'; P.t0 = s.t; rep.notes.push(`${x.name}: ${x.who === 'mta' ? 'the federal government agreed to pay its share' : 'the City Council approved it'}. Work starts.`); }
      else if (s.t - P.t >= 8) { P.st = 'refused'; rep.notes.push(`${x.name}: ${x.who === 'mta' ? 'the federal government would not pay its share' : 'planning stalled'}. You can propose it again later.`); }
    } else if (P.st === 'building') {
      T.cost += x.city / (x.q / 4);
      // big projects slip: about one quarter in five adds a quarter
      if (ev && R() < 0.2) P.slip++;
      P.left--; if (P.left + P.slip <= 0) { P.st = 'open'; rep.events.push({ k: 'good', t: x.study ? x.name.split(':')[0] + ': planning finished' : x.name.split(':')[0] + ' opens', d: x.study ? 'The study is done. Building it would be a decision for the next City Council.' : 'Riders switch from crowded buses and cars.' }); }
    }
    if (P.st === 'refused' && s.t - P.t >= 8) delete T.st[x.id];
  });
  T.cut = { MN: 0, BX: 0, BK: 0, QN: 0, SI: 0 }; T.rides = 0; T.ghg = 0;
  TPROJ.forEach(x => { const P = T.st[x.id]; if (P && P.st === 'open') { for (const b in x.cut) T.cut[b] += x.cut[b]; T.rides += x.rides; T.ghg += x.ghg; } });
  // street space: tram priority and superblocks speed trips in the outer districts as they add up
  const st = s.pol.streets, perYr = st === 'st2' ? 0.01 : st === 'st1' ? 0.005 : 0;
  T.streets = Math.min(0.06, (T.streets || 0) + perYr / 4);
  ['BX', 'BK', 'QN', 'SI'].forEach(b => T.cut[b] += T.streets);
  if (s.t === 0) T.streets = 0;
}
function tpOpenYear(s, x) { const P = (s.tp || {}).st ? s.tp.st[x.id] : null; if (!P || P.st !== 'building') return null; const q = s.t + P.left + P.slip; return 2027 + Math.floor(q / 4); }

// ---- "Sozialhilfe NEU": the federal framework law from 1 January 2027 cuts some minimum-income rates; Vienna decides whether to top up ----
const SNAP0 = { people: 135000, benefitsB: 1.14, share: 0.1 };   // about 10% of benefits are cut by the new rules (integration phase, child rates): model estimate
const SNAP_OPTS = [
  { id: 'pay', label: 'Top up from city money', d: 'Where the law allows, Vienna adds its own housing and child payments so families get what they got before. Costs about €0.11B a year.' },
  { id: 'lobby', label: 'Protect children, apply the rest', d: 'Families with children keep their money; single adults in the integration phase get less. Costs about half.' },
  { id: 'cut', label: 'Apply the law as written', d: 'The new lower rates apply in full. The city saves about €0.11B a year; more households cannot afford food and rent.' },
];
function snapOf(s) { if (!s.snap) s.snap = { pass: null, paid: 0, cutShare: 0, lobby: false, asked: false }; return s.snap; }
function snapStep(s, rep, ev, R, sandbox) {
  const N = snapOf(s);
  if (s.year === 2027 && s.q === 1 && N.pass == null) { N.pass = sandbox ? 0 : 1; }
  if (s.year === 2027 && s.q === 2 && N.pass > 0 && !N.asked) {
    N.asked = true; const amt = SNAP0.benefitsB * SNAP0.share;
    // until Vienna decides, the city keeps paying the old rates
    pushDecision(s, { kind: 'snap', id: 'snap', def: 'pay', t: 'Minimum income: the new federal rules', d: `"Sozialhilfe NEU" took effect on 1 January 2027 and Vienna must write it into its own law. Applied as written, it cuts about €${amt.toFixed(2)}B a year from the minimum income of about 135,000 Viennese, mostly newcomers and large families.`, chip: 'Minimum income', why: 'Decide how Vienna puts the new federal rules into its own law.', btn: 'Decide on minimum income', dflt: 'If you do not decide, the city tops up and keeps paying the old rates.', opts: SNAP_OPTS, src: 'shPlan' });
  }
  return N;
}
function snapDecide(s, oid) {
  const N = snapOf(s), amt = SNAP0.benefitsB * SNAP0.share * (N.pass || 0);
  if (oid === 'pay') { N.paid = 0; N.cutShare = 0; s.support -= 0.3; }
  else if (oid === 'lobby') { N.paid = -amt / 2; N.cutShare = SNAP0.share / 2; N.lobby = false; s.support += 0.2; }
  else { N.paid = -amt; N.cutShare = SNAP0.share; s.support += 0.3; }
}
// lost benefits: share of benefits cut × about 0.15 of food insecurity among recipients (assumption)
function snapInsec(s) { const N = s.snap; return N ? N.cutShare * 0.15 : 0; }


// ===== TAXES, WHO PAYS, POLITICS, FINANCE =====
// Vienna's receipts 2027 (draft budget €20.78B). Most money is Vienna's share of federal taxes; the city sets only a few levies itself.
// Split (model estimate, €B): shared federal taxes 9.0, municipal payroll tax 1.5, housing contribution 0.71, U-Bahn levy 0.10, parking 0.28,
// water/sewer/waste fees 0.95, overnight tax 0.12, property tax 0.14, other income (charges, rents, transfers, dividends) 8.0
// prop[]: levies the City Council and Landtag set: 0 parking (index), 1 water/sewer/waste fees (index), 2 overnight tax %, 3 U-Bahn levy €/employee/week, 4 vacancy levy €/m²/yr, 5 housing contribution % of payroll
// federal: mill = wealth tax % on net wealth over €1M, rptt = inheritance tax % on estates over €1M, corp = property-tax base (% of today's values),
// commuter = municipal payroll tax rate %, sales = Vienna's share of shared taxes (index, 2027 = 100)
const TAX0 = { pit: [0, 0, 0, 0], mill: 0, prop: [100, 100, 8, 2, 0, 1.5], corp: 100, ubt: 0, sales: 100, rptt: 0, commuter: 3, pat: 0 };
const TAXDEF = [
  { id: 'prop0', g: 'prop', i: 0, name: 'Parking charges and resident permits (2027 = 100)', unit: 'idx', min: 50, max: 200, step: 1, who: 'council' },
  { id: 'prop1', g: 'prop', i: 1, name: 'Water, sewer and waste fees (2027 = 100)', unit: 'idx', min: 80, max: 130, step: 1, who: 'council' },
  { id: 'prop2', g: 'prop', i: 2, name: 'Overnight tax on hotel stays', unit: '%', min: 3, max: 12, step: 0.1, who: 'council', note: 'Rises from 5% to 8% in July 2027 (already law)' },
  { id: 'prop3', g: 'prop', i: 3, name: 'U-Bahn levy on employers (€ per employee per week)', unit: '€', min: 1, max: 8, step: 0.1, who: 'council', note: 'Unchanged since 2012: the coalition promised no higher levies in 2027' },
  { id: 'prop4', g: 'prop', i: 4, name: 'Vacancy levy on flats empty over 6 months (€ per m² a year)', unit: '€', min: 0, max: 30, step: 0.5, who: 'council', note: 'States may levy it since 2024; Styria, Salzburg and Tyrol do' },
  { id: 'prop5', g: 'prop', i: 5, name: 'Housing contribution (% of payroll, half paid by workers)', unit: '%', min: 1, max: 2.5, step: 0.05, who: 'council', note: 'Raised from 1% to 1.5% in January 2026' },
  { id: 'mill', g: 'mill', name: 'Federal wealth tax on fortunes over €1M', unit: '%', min: 0, max: 2, step: 0.1, who: 'albany', note: 'Austria abolished its wealth tax in 1994' },
  { id: 'rptt', g: 'rptt', name: 'Federal inheritance tax on estates over €1M', unit: '%', min: 0, max: 40, step: 1, who: 'albany', note: 'Abolished in 2008' },
  { id: 'corp', g: 'corp', name: 'Property-tax base: up-to-date values (% of today\'s)', unit: '%', min: 100, max: 400, step: 5, who: 'albany', note: 'Assessed values date from 1973; the base is federal law' },
  { id: 'commuter', g: 'commuter', name: 'Municipal payroll tax (Kommunalsteuer) rate', unit: '%', min: 3, max: 4.5, step: 0.05, who: 'albany', note: 'Fixed by federal law at 3%' },
  { id: 'sales', g: 'sales', name: 'Vienna\'s share of shared federal taxes (2027 = 100)', unit: 'idx', min: 100, max: 110, step: 0.5, who: 'albany', note: 'Set in the fiscal equalisation law, renegotiated for 2029' },
];
// Ten groups of Vienna's ~960,000 households by disposable income (shares follow EU-SILC for Austria, a little more unequal; model estimate).
// renter = share renting (about 80% of Viennese households rent).
const GROUPS = [
  { id: 'd1', name: 'Bottom 10%', units: 96e3, share: 0.025, renter: 0.95 },
  { id: 'd2', name: '10–20%', units: 96e3, share: 0.042, renter: 0.93 },
  { id: 'd3', name: '20–30%', units: 96e3, share: 0.053, renter: 0.9 },
  { id: 'd4', name: '30–40%', units: 96e3, share: 0.063, renter: 0.88 },
  { id: 'd5', name: '40–50%', units: 96e3, share: 0.073, renter: 0.85 },
  { id: 'd6', name: '50–60%', units: 96e3, share: 0.084, renter: 0.8 },
  { id: 'd7', name: '60–70%', units: 96e3, share: 0.096, renter: 0.75 },
  { id: 'd8', name: '70–80%', units: 96e3, share: 0.111, renter: 0.7 },
  { id: 'd9', name: '80–90%', units: 96e3, share: 0.135, renter: 0.62 },
  { id: 'p90', name: 'Top 10–1%', units: 86.4e3, share: 0.218, renter: 0.5 },
  { id: 'p99', name: 'Top 1%', units: 9.6e3, share: 0.10, renter: 0.35 },
];
const AGI0 = 48e9;   // disposable household income in Vienna, 2027 (model estimate)
const TRANSF = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];   // disposable income already includes transfers
function resources(s, inc, i) { return inc + TRANSF[i]; }
function gIncome(s, g, i) { const top = i === 10 ? s.ec.top / 100 : i === 9 ? 0.5 + 0.5 * s.ec.top / 100 : 1; return g.share * AGI0 / g.units * Math.pow(1.025, s.t / 4) * top; }
function pitUnit(inc, tx) { return 0; }   // income tax is federal; kept for the shared engine
const PIT_E = [0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.08, 0.15, 0.4];
const CONS = GROUPS.map((g, i) => g.units * Math.pow(g.share * AGI0 / g.units, 0.65));
const CONS_T = CONS.reduce((a, b) => a + b, 0);
const VAC0 = 50000;   // flats empty for more than 6 months (model estimate; many more have no main residence)
function vacMob(rate) { return Math.min(0.3, rate / 20 * 0.3); }   // share of empty flats brought back by the levy, at most 30% (assumption)
// Receipts (€B/yr) by source with behavioural response, plus who pays (€ per household) by group
function taxCalc(s, tx) {
  const T0 = TAX0, A = s.A, t = s.t, gr = Math.pow(1.025, t / 4), clim = s.ec.climate / 100;
  const inc = GROUPS.map((g, i) => gIncome(s, g, i));
  const emp = s.lab ? (s.lab.lf - s.lab.unemployed) / (s.k.emp0 || (s.lab.lf - s.lab.unemployed)) : 1;
  const O = s.oc, av = O ? O.av : { top: 0, corp: 0 };
  const gcpF = s.ec.gcp0 ? s.ec.gcp / s.ec.gcp0 : 1, popF = s.ec.pop0 ? s.pop / s.ec.pop0 : 1;
  const shared = 9.0 * (tx.sales / 100) * Math.pow(gcpF, 0.8) * Math.pow(popF, 0.9) * Math.pow(1.03, t / 4);
  const kst = 1.5 * Math.pow(tx.commuter / T0.commuter, 1 - A.eCorp) * emp * gr * Math.pow(clim, 0.5) * (1 - av.corp);
  const wbf = 0.705 * Math.pow(tx.prop[5] / T0.prop[5], 0.9) * emp * gr;
  const dga = 0.099 * Math.pow(tx.prop[3] / T0.prop[3], 1 - A.eProp4) * emp * (1 - av.corp);
  const park = 0.28 * Math.pow(tx.prop[0] / T0.prop[0], 0.7) * Math.pow(gr, 0.5);
  const fees = 0.95 * (tx.prop[1] / T0.prop[1]) * gr;
  const ort = 0.115 * Math.pow(tx.prop[2] / T0.prop[2], 1 - A.eSales) * gr;
  const vacN = VAC0 * (1 - vacMob(tx.prop[4]));
  const vac = tx.prop[4] * 70 * vacN * 0.8 / 1e9;
  const grund = 0.135 * (tx.corp / T0.corp) * Math.pow(gr, 0.3);
  const wealth = 0.36 * tx.mill * Math.pow(Math.max(0.2, 1 - 0.15 * tx.mill), A.eTop) * gr * (1 - av.top);
  const inh = 0.08 * tx.rptt / 25 * gr * (1 - av.top * 0.5);
  const other = 6.5 * gr;
  const parts = { 'Shared federal taxes': shared, 'Municipal payroll tax': kst, 'Housing contribution': wbf, 'U-Bahn levy': dga, 'Parking': park, 'Water, sewer and waste fees': fees, 'Overnight tax': ort, 'Vacancy levy': vac, 'Property tax': grund, 'Wealth tax (Vienna\'s share)': wealth, 'Inheritance tax (Vienna\'s share)': inh, 'Other income (charges, rents, transfers)': other };
  // who pays: € per household per group (residents only; visitors pay the overnight tax)
  const wage = GROUPS.map((g, i) => g.units * Math.max(0, inc[i] - 9000)); const wageT = wage.reduce((a, b) => a + b, 0);
  const capShare = [0.005, 0.005, 0.01, 0.01, 0.015, 0.02, 0.025, 0.03, 0.08, 0.3, 0.5];
  const car = GROUPS.map((g, i) => g.units * Math.min(1, 0.2 + i * 0.07)); const carT = car.reduce((a, b) => a + b, 0);
  const flat = GROUPS.map((g, i) => g.units * Math.pow(inc[i], 0.3)); const flatT = flat.reduce((a, b) => a + b, 0);
  const vacOwn = [0, 0, 0, 0, 0, 0, 0.02, 0.03, 0.15, 0.4, 0.4];
  const wTop = [0, 0, 0, 0, 0, 0, 0, 0, 0.01, 0.14, 0.85], iTop = [0, 0, 0, 0, 0, 0, 0, 0.01, 0.04, 0.35, 0.6];
  const pay = GROUPS.map((g, i) => {
    let v = 0;
    v += (kst + dga) * 1e9 * (0.6 * wage[i] / wageT + 0.4 * capShare[i]);
    v += wbf * 1e9 * (0.5 * wage[i] / wageT + 0.5 * (0.6 * wage[i] / wageT + 0.4 * capShare[i]));
    v += park * 1e9 * car[i] / carT;
    v += (fees + grund * A.passThrough) * 1e9 * flat[i] / flatT + grund * (1 - A.passThrough) * 1e9 * capShare[i];
    v += vac * 1e9 * vacOwn[i] + wealth * 1e9 * 4 * wTop[i] + inh * 1e9 * 4 * iTop[i];
    return v / g.units;
  });
  return { parts, pitTop: wealth + inh, total: Object.values(parts).reduce((a, b) => a + b, 0), pat: 0, pay, inc, vacBack: VAC0 * vacMob(tx.prop[4]), rate: pay.map((p, i) => p / resources(s, inc[i], i)) };
}
// Net yearly gain or loss per household from your laws, plan and levies, by group (€)
function distribution(s) {
  const now = taxCalc(s, s.tax), base = taxCalc(s, TAX0);
  const { fx, flags } = fxAll(s);
  const inc = now.inc;
  const wLow = GROUPS.map((g, i) => g.units * Math.max(0.2, 1.3 - 0.11 * i)); const wLowT = wLow.reduce((a, b) => a + b, 0);
  const wEq = GROUPS.map(g => g.units); const wEqT = wEq.reduce((a, b) => a + b, 0);
  const benefit = { rent: [], care: [], fares: [], food: [], jobs: [], health: [], social: [] };
  const careTotal = Math.max(0, (s.cc.usable ?? s.cc.seats) - 62000) * 6000;
  const fareTotal = s.pol.transit === 't2' ? 0.75e9 : s.pol.transit === 't1' ? 0.1e9 : 0;
  const foodTotal = s.f.stores * s.A.storeReach * 300;
  const jgTotal = s.lab.jg * 15000;
  const healthTotal = s.pol.health === 'm2' ? s.pop * 400 : s.pol.health === 'm1' ? s.pop * 60 : 0;
  const socialTotal = s.h.social * 4000;
  GROUPS.forEach((g, i) => {
    const rentPaid = Math.min(20000, Math.max(5000, 0.3 * inc[i]));
    benefit.rent.push(g.renter * rentPaid * s.h.rentPolicy / 100);
    benefit.care.push(careTotal * wEq[i] / wEqT / g.units);
    benefit.fares.push(fareTotal * wLow[i] / wLowT / g.units);
    benefit.food.push(i < 5 ? foodTotal / 5 / g.units : 0);
    benefit.jobs.push(i === 0 ? jgTotal * 0.6 / g.units : i === 1 ? jgTotal * 0.4 / g.units : 0);
    benefit.health.push(healthTotal * (i < 7 ? wLow[i] : wLow[i] * 0.3) / wLowT / g.units);
    benefit.social.push(i >= 1 && i <= 5 ? socialTotal / 5 / g.units : 0);
  });
  return GROUPS.map((g, i) => {
    const taxD = now.pay[i] - base.pay[i];
    const ben = Object.keys(benefit).reduce((a, k) => a + benefit[k][i], 0);
    const net = ben - taxD;
    return { id: g.id, name: g.name, inc: inc[i], taxRate: now.rate[i] * 100, taxRate0: base.rate[i] * 100, taxD, ben, net, netPct: net / resources(s, inc[i], i) * 100, res: resources(s, inc[i], i), parts: Object.fromEntries(Object.keys(benefit).map(k => [k, benefit[k][i]])) };
  });
}
// ---- City Council (Gemeinderat, 100 seats; it also sits as the Landtag for state laws) ----
// Seats after the April 2025 election: SPÖ 43, FPÖ 22, Greens 15, NEOS 10, ÖVP 10. The SPÖ–NEOS coalition has 53; SPÖ and Greens together have 58.
const BLOCS = [
  { id: 'prog', name: 'SPÖ (your party)', seats: 43, color: 'var(--s1)' },
  { id: 'main', name: 'Greens', seats: 15, color: 'var(--s3)' },
  { id: 'cs', name: 'NEOS (coalition partner)', seats: 10, color: 'var(--s4)' },
  { id: 'opp', name: 'FPÖ and ÖVP', seats: 32, color: 'var(--s2)' },
];
const MAJ = 51, SEATS_ALL = 100;
// share of each bloc voting yes at 50% public support: [SPÖ, Greens, NEOS, FPÖ+ÖVP]. Model judgment, not polling.
const COUNCIL_TILT = { h1: [1, 1, 0.1, 0.6], h3: [0.85, 0.9, 0.05, 0], h4: [0.05, 0.1, 0, 0], l2: [1, 1, 0.5, 0.1], e1: [1, 1, 0.4, 0.5], e2: [0.8, 0.9, 0, 0.3], f1: [1, 0.9, 0.4, 0.2], f2: [0.85, 0.6, 0, 0], f4: [0.2, 0, 0, 0],
  t1: [0.9, 0.9, 0.1, 0.8], t2: [0.6, 0.85, 0, 0.1], m1: [1, 1, 0.7, 0.4], o1: [1, 1, 0.3, 0.2], z1: [1, 1, 0.7, 0.2], z3: [1, 1, 0.6, 0.1], x2: [1, 1, 0.6, 0], v1: [1, 1, 0.6, 0.2], v2: [1, 1, 0.3, 0.1],
  w1: [1, 1, 0.5, 0.1], w3: [0.1, 0, 0, 0], j1: [0.9, 1, 0.1, 0.1], c1: [1, 1, 0.9, 0.3], u1: [1, 1, 0.8, 0.3], p1: [0.6, 0.2, 0, 0], p2: [0.6, 0.5, 0.3, 0], p3: [0.9, 1, 0.6, 0.1], p4: [0.6, 0.5, 0.4, 0.1],
  r3: [0.2, 0, 0.1, 1], cs1: [1, 1, 1, 0.6], cs2: [0.4, 0, 0.6, 0.2], g1: [1, 1, 0.6, 0], g2: [0.8, 1, 0.2, 0], k1: [0.5, 0.2, 0.1, 0], k2: [0.6, 0.3, 0.9, 0.4], k3: [0.9, 0.6, 0, 0], k4: [0.95, 0.8, 0.3, 0],
  of1: [0.8, 1, 0.2, 0.3], ad0: [0.05, 0, 0.8, 0.9], ad2: [1, 1, 0.3, 0], mt1: [1, 1, 0.6, 0.5], mt2: [1, 1, 0.5, 0.4], im1: [1, 1, 0.8, 0], vo1: [0.1, 0, 0.6, 0.5], vo2: [1, 1, 0.3, 0.1], lu1: [0.8, 0.5, 1, 0.3] };
LAWS.forEach(l => l.opts.forEach(o => { const t = COUNCIL_TILT[o.id]; if (t) o.council = { prog: t[0], main: t[1], cs: t[2], opp: t[3] }; }));
function lawRadical(o) {
  const e = o.fx || {};
  return (e.op || 0) * 2 + (e.capex || 0) * 0.1 + (e.legal || 0) * 0.6 + Math.max(0, -(e.climate || 0)) * 0.8 + (e.seize || e.nationalize ? 4 : 0) + Math.max(0, -(e.rentG || 0)) * 0.5 + ((e.privFood || 0) < 0 ? 1.5 : 0) + (e.ration ? 3 : 0) - Math.max(0, e.support || 0) * 0.1;
}
function councilVote(s, o) {
  const r = lawRadical(o), sh = (s.support - 50) / 100;
  const tilt = o.council || {};
  const c = s.cn || {};
  const p = { prog: tilt.prog ?? (0.97 - Math.max(0, r - 5) * 0.12), main: tilt.main ?? (0.9 - Math.max(0, r - 3) * 0.1), cs: tilt.cs ?? (0.75 - r * 0.25), opp: tilt.opp ?? Math.max(0, 0.1 - r * 0.05) };
  const g = grudgeOf(s); p.cs -= g * 1.5; p.main -= g / 3; p.prog += (c.loyal || 0);
  const st = seatsOf(s);
  const by = BLOCS.map(b => ({ id: b.id, seats: st[b.id], yes: Math.round(st[b.id] * Math.max(0, Math.min(1, p[b.id] + sh + (s.op ? blocShift(s, b.id) / 100 : 0)))) }));
  const yes = by.reduce((a, b) => a + b.yes, 0);
  return { yes, no: SEATS_ALL - yes, pass: yes >= MAJ, by, short: Math.max(0, MAJ - yes) };
}
function propTaxVote(s, tx) {
  // the coalition promised no higher levies for 2027; NEOS resist payroll levies, Greens want the vacancy levy, FPÖ and ÖVP oppose every rise. Cuts pass easily.
  const d = tx.prop.map((v, c) => v / TAX0.prop[c] - 1); const sh = (s.support - 50) / 100;
  const vacOn = tx.prop[4] > 0.01 && TAX0.prop[4] < 0.01 ? Math.min(1, tx.prop[4] / 10) : 0;
  const hikeAll = Math.max(0, d[0]) * 1 + Math.max(0, d[1]) * 3 + Math.max(0, d[2]) * 0.3 + Math.max(0, d[3]) * 0.6 + Math.max(0, d[5]) * 1.5;
  const noLevy = s.year <= 2027 ? 0.25 : 0;
  const p = { prog: 0.95 - Math.max(0, d[1]) * 2 - Math.max(0, d[0]) * 0.5 + sh, main: 0.7 + vacOn * 0.3 + Math.max(0, d[3]) * 0.2 - Math.max(0, d[1]) * 1.5 + sh, cs: 0.85 - hikeAll * 2 - vacOn * 0.8 - noLevy + sh, opp: 0.1 - hikeAll * 0.5 - vacOn * 0.1 + sh };
  const g = grudgeOf(s); p.cs -= g * 1.5; p.main -= g / 3; const st = seatsOf(s);
  const by = BLOCS.map(b => ({ id: b.id, seats: st[b.id], yes: Math.round(st[b.id] * Math.max(0, Math.min(1, p[b.id]))) }));
  const yes = by.reduce((a, b) => a + b.yes, 0);
  return { yes, no: SEATS_ALL - yes, pass: yes >= MAJ, by };
}

// ---- Shaping the City Council: deals, the SPÖ list for 2030, the April 2030 election, a citywide consultation ----
// The mayor cannot change the Council's powers, but as party leader can shape the SPÖ list and what partners are offered.
const SEATS0 = { prog: 43, main: 15, cs: 10, opp: 32 };
const DEAL_VOTE = 0.006;  // €B/yr of district projects and concessions per vote won for an ordinary law (model assumption); bigger, more radical laws cost more per vote
const DEAL_MAX = 5;       // only near-misses can be bought; nobody can be paid to reverse a big no
const OPEN_2029 = 20;     // places on the SPÖ list that change hands before an election (model assumption)
const PRIM = { none: { g: 0, base: 0, k: 0, label: 'Leave the SPÖ list to the district parties' }, some: { g: 0.04, base: 1, k: 3, label: 'Put your people on safe list places' }, broad: { g: 0.1, base: 2, k: 6, label: 'Replace the old guard across the list' } };
// Options a citywide consultation (Volksbefragung) can ask about: how the city is organised, not federal law or new levies.
const CHARTER_OK = ['p1', 'p2', 'p3', 'p4', 'k1', 'k2', 'k3', 'k4', 'z1', 'z3', 'l2', 't1', 'st2'];
function cnOf(s) { if (!s.cn) s.cn = { seats: { ...SEATS0 }, deals: {}, prim: 'none', primDone: null, grudge: 0, crc: null, crcLog: [], el: null, loyal: 0 }; return s.cn; }
function seatsOf(s) { return s && s.cn ? s.cn.seats : SEATS0; }
function grudgeOf(s) { if (!s || !s.cn) return 0; const c = s.cn; return c.grudge + (c.primDone ? 0 : PRIM[c.prim || 'none'].g); }
function dealCost(s) { if (!s.cn) return 0; let t = 0; for (const lid in s.cn.deals) { const d = s.cn.deals[lid]; if (s.pol[lid] === d.oid) t += d.votes * (d.per || DEAL_VOTE); } return t; }
function dealPer(o) { return DEAL_VOTE * (1 + Math.max(0, lawRadical(o))); }
function dealQuote(s, o) { const v = councilVote(s, o), per = dealPer(o); return v.pass ? null : v.short <= DEAL_MAX ? { votes: v.short, per, cost: v.short * per, v } : { votes: v.short, per, cost: null, v }; }
function makeDeal(s, lid, oid) { const o = LAWS.find(l => l.id === lid).opts.find(x => x.id === oid); const q = dealQuote(s, o); if (!q || q.cost == null) return false; cnOf(s).deals[lid] = { oid, votes: q.votes, per: q.per, t: s.t }; s.pol[lid] = oid; delete s.pending[lid]; return q; }
function primOpen(s) { return !(s.cn && s.cn.primDone) && (s.year < 2029 || (s.year === 2029 && s.q <= 4)); }
function charterOptions(s) { return LAWS.flatMap(l => l.opts.filter(o => CHARTER_OK.includes(o.id) && s.pol[l.id] !== o.id).map(o => ({ lid: l.id, oid: o.id, law: l.name, name: o.name }))); }
function crcBallotYear(s) { return s.q <= 2 ? s.year : s.year + 1; }
function crcYes(s, o) { return 53 + (s.support - 50) * 0.8 - lawRadical(o) * 1.5; }
function startCRC(s, lid, oid) { const c = cnOf(s); if (c.crc || s.lost) return false; const y = crcBallotYear(s); if (y > 2031) return false; c.crc = { lid, oid, year: y, from: s.t }; return c.crc; }
function cnStep(s, rep, R, ev, sandbox) {
  const c = cnOf(s);
  for (const lid in c.deals) if (s.pol[lid] !== c.deals[lid].oid) delete c.deals[lid];
  c.grudge *= 0.97;
  // December 2029: the SPÖ draws up its list for the April 2030 election
  if (s.year === 2029 && s.q === 4 && !c.primDone) {
    const P = PRIM[c.prim || 'none'], str = Math.max(0, Math.min(1, (s.support - 38) / 30));
    let gain = P.base + P.k * str + (ev && !sandbox && P.k ? (R() * 2 - 1) * 1.5 : 0); gain = Math.max(0, Math.round(gain));
    c.primDone = { prim: c.prim || 'none', gain };
    if (c.prim === 'broad') c.grudge += 0.1 * (1 - str * 0.6);
    if (c.prim !== 'none') rep.events.push({ k: gain > 0 ? 'good' : 'warn', t: 'The SPÖ list for 2030', d: gain > 0 ? `${gain} of your allies get safe places on the SPÖ list. If the SPÖ holds its vote, they enter the City Council in spring 2030 and vote with you.` : 'The district parties keep their own people on the list. Those you tried to push aside remember it.' });
  }
  // April 2030: all 100 seats
  if (s.year === 2030 && s.q === 2 && !c.el) {
    const share = s.el2029 ? s.el2029.share : voteShare(s);
    const before = { ...c.seats }, d = share - V0;
    const st = c.seats;
    st.prog = Math.max(25, Math.min(55, Math.round(SEATS0.prog + d * 1.1)));
    st.main = Math.max(5, Math.round(SEATS0.main - d * 0.2));
    st.cs = Math.max(0, Math.round(SEATS0.cs - d * 0.2));
    st.opp = SEATS_ALL - st.prog - st.main - st.cs;
    c.loyal = Math.min(0.15, (c.primDone ? c.primDone.gain : 0) * 0.015);
    c.el = { before, after: { ...st } };
    c.grudge *= 0.5;
    rep.events.push({ k: st.prog >= before.prog ? 'good' : 'bad', t: 'New City Council elected', d: `All 100 seats were on the ballot. From May 2030 the SPÖ has ${st.prog} seats (was ${before.prog}), the Greens ${st.main} (was ${before.main}), NEOS ${st.cs} (was ${before.cs}), FPÖ and ÖVP together ${st.opp} (was ${before.opp}).` });
  }
  // citywide consultation: held in the autumn; the City Council follows a yes
  if (c.crc && s.q === 4 && s.year === c.crc.year) {
    const x = c.crc, l = LAWS.find(q => q.id === x.lid), o = l.opts.find(q => q.id === x.oid);
    if (s.lost) { c.crcLog.push({ ...x, res: 'dropped' }); c.crc = null; }
    else {
      const yes = crcYes(s, o) + (ev && !sandbox ? (R() * 2 - 1) * 5 : 0), pass = yes >= 50 || sandbox;
      c.crcLog.push({ ...x, yes, res: pass ? 'passed' : 'failed' }); c.crc = null;
      if (pass) { s.pol[x.lid] = x.oid; delete s.pending[x.lid]; rep.events.push({ k: 'good', t: 'Viennese vote yes in the citywide consultation', d: `"${o.name}" wins ${yes.toFixed(0)}% yes. The consultation is not binding, but the City Council adopts it; it still has to be paid for in the budget.` }); }
      else { s.support -= 1; rep.events.push({ k: 'bad', t: 'Viennese vote no in the citywide consultation', d: `"${o.name}" gets only ${yes.toFixed(0)}% yes. The opposition calls the consultation a waste of money.` }); }
    }
  }
}
// ---- Union contracts (Taylor Law: public-sector strikes are illegal in New York) ----
const CONTRACTS = [
  { id: 'dc37', at: [2027, 4], name: 'younion: city staff (about 30,000 in departments)', desc: 'Vienna usually follows the federal civil-service pay deal agreed each autumn. Each 1% a year across the city\'s staff costs ≈ €45M in year one and compounds.', share: 0.6 },
  { id: 'pba', at: [2027, 2], name: 'Hospital doctors and nurses (Health Association)', desc: 'Doctors and nurses in the city hospitals have pushed for more pay and more staff since 2023; shortages close beds and operating theatres.', share: 0.25, uniformed: true },
  { id: 'uft', at: [2028, 4], name: 'Kindergarten and after-school staff', desc: 'The city employs most kindergarten educators. Pay and group sizes are a recurring dispute; many leave the job within a few years.', share: 0.15 },
];
const RAISE_OPTS = [{ id: 'r2', r: 2, label: 'One point below inflation', d: 'Saves money; morale and union support fall, staff work to rule for a year.' }, { id: 'r3', r: 3, label: 'In line with inflation', d: 'The usual outcome, close to the federal civil-service deal.' }, { id: 'r4', r: 4, label: 'One point above inflation', d: 'Real raises. Costs more every year; morale, hiring and support rise.' }];


// ===== DEEP ECONOMY LAYER =====
// Public enterprises, information, queues, informal economy, corruption, investment cycle, transit, protest.
// Behavioural parameters follow the planning literature (Kornai 1980, 1986; Weitzman 1980; Berliner 1957; Ward 1958;
// Estrin 1983; Medina 2011). Their sizes are model assumptions, listed in Sources and tested in Scenarios.
const REGIMES = {
  k0: { prod: 0.97, name: 'City agencies', conceal: 0.03, hoard: 0.05, quality: 0, soft: 1.0, wage: 0, push: 1.0, hunger: 0.05, info: 0, falsify: 0 },
  k1: { prod: 0.95, name: 'Output targets', conceal: 0.12, hoard: 0.18, quality: -0.6, soft: 1.0, wage: 0, push: 1.06, hunger: 0.25, info: -0.03, falsify: 0.05 },
  k2: { prod: 1.04, name: 'Self-financing', conceal: 0.05, hoard: 0.06, quality: 0.25, soft: 0.3, wage: 0.15, push: 0.98, hunger: 0.05, info: 0.01, falsify: 0.01 },
  k3: { prod: 1.0, name: 'Worker self-management', conceal: 0.06, hoard: 0.08, quality: 0.3, soft: 0.6, wage: 0.6, push: 1.0, hunger: 0.15, info: 0, falsify: 0.01 },
  k4: { prod: 1.01, name: 'Negotiated coordination', conceal: 0.04, hoard: 0.07, quality: 0.2, soft: 0.8, wage: 0.2, push: 0.99, hunger: 0.1, info: 0.04, falsify: 0.01 },
};
const COMMUTE0 = { BX: 32, BK: 30, MN: 24, QN: 34, SI: 28 }; // minutes one way (model estimate)
function deepInit() {
  return {
    conceal: 0.03, hoardNow: 0.05, quality: 100, dataGap: 3, phantom: 0, subsidy: 0, closures: 0,
    stalled: 0, stalledB: 0, hunger: 0.05,
    waitlist: 18000, waitYears: 0, lottery: 30, queueMin: 0, spill: 0,
    informal: 7, leak: 1.5, late: 50, scandal: 0,
    crowd: 1.0, transitCap: 0, commute: Object.assign({}, COMMUTE0), commuteAvg: 30,
    protest: 0, epidemic: 0, auditFound: 0, supPen: 0, peWeight: 0,
  };
}
function peWeight(s) {
  // share of the city economy run by public enterprises (public housing, city stores, utilities, socialized firms)
  const hs = (s.h.nychaUnits + s.h.social + s.bor.reduce((a, b) => a + b.pubUnits, 0)) / s.h.units;
  const st = Math.min(1, (s.f.stores || 0) / 150) * 0.1;
  const en = 0.15;   // Wien Energie, Wiener Linien and the hospitals are already city-owned
  const fi = s.pol.work === 'w3' ? 0.35 : s.pol.work === 'w2' ? 0.1 : s.pol.work === 'w1' ? 0.04 : 0;
  return Math.min(1, hs * 0.6 + st + en + fi);
}
// before production: how enterprises and data shape the plan's efficiency and costs
function deepPre(s, fx, P, rep, ev, R) {
  const D = s.d || (s.d = deepInit());
  const g = REGIMES[s.pol.firms] || REGIMES.k0;
  const w = D.peWeight = peWeight(s);
  const audit = 1 - Math.exp(-(P.audit || 0) / 0.15); // 0..1 effectiveness of statistics & inspection
  D.audit = audit;
  // ratchet: firms that know next year's target is based on this year's report hide capacity (Weitzman 1980)
  const ratchet = s.pol.firms === 'k1' ? 1.6 : 1;
  const concealT = g.conceal * ratchet * (1 - 0.7 * audit);
  D.conceal += (concealT - D.conceal) * 0.3;
  D.hoardNow += (g.hoard * (1 - 0.4 * audit) - D.hoardNow) * 0.3;
  const falsify = g.falsify * (1 - 0.8 * audit);
  D.dataGap = (D.conceal + falsify) * 100 * (0.4 + 0.6 * w) + 2;
  // late contracts and payments (model estimate: about half run late)
  D.late = Math.max(20, Math.min(98, 50 + (s.capUse - 60) * 0.12 - (s.lab.plannersTrained || 0) / 600 - audit * 6));
  // corruption and procurement leakage rise with fast-growing programmes, fall with audits
  const growth = Math.max(0, (s.capUse || 0) - 60) / 100;
  D.leak = Math.max(0.5, Math.min(12, 1.5 + growth * 6 + (s.pol.firms === 'k1' ? 1.5 : 0) + w * 2 - audit * 2.5));
  D.hunger = g.hunger;
  // quality drifts with incentives: quantity targets erode it (Kornai 1980)
  D.quality = Math.max(40, Math.min(115, D.quality + g.quality * (0.3 + 0.7 * w) + (100 - D.quality) * 0.02));
  // effects on the rest of the model
  const infoPen = D.dataGap / 100 * 0.6 - g.info;
  s.info = Math.max(0.2, Math.min(0.95, s.info - infoPen * 0.3));
  D.prodMul = 1 + w * ((g.prod || 1) - 1);
  const effMul = (1 - D.leak / 100) * (1 + (g.push - 1) * w) * (1 - (D.late - 50) / 600) * (0.96 + 0.04 * s.lab.morale);
  const costMul = 1 + D.hoardNow * (0.3 + 0.7 * w) * 0.5;
  // audits uncover phantom output
  if (ev && D.phantom > 300 && audit > 0.2 && R() < audit * 0.5) {
    const found = D.phantom * (0.5 + 0.5 * audit); D.phantom -= found; D.auditFound += found;
    rep.events.push({ k: 'warn', t: 'Audit finds phantom completions', d: `Inspectors find that about ${Math.round(found).toLocaleString('en-US')} public homes reported as finished are not ready for tenants. Under output targets, managers report to the target, not to reality.` });
    s.support -= 1;
  }
  return { effMul, costMul, wageAdd: g.wage * w };
}
// after production: queues, informal economy, transit, protest, shocks
function deepPost(s, ctx, rep, ev, R) {
  const D = s.d, H = s.h, F = s.f, L = s.lab, g = REGIMES[s.pol.firms] || REGIMES.k0, w = D.peWeight;
  const unemp = (L.unemployed / L.lf) * 100;
  // reported vs real: falsified completions accumulate as phantom homes
  D.phantom += (H.pubDone || 0) * g.falsify * (1 - 0.8 * D.audit);
  // soft budget constraint: losses of public enterprises are covered by the city (Kornai 1986)
  const peCost = (ctx.storeOps || 0) + (s.pol.energy === 'e2' ? 0.3 : 0) + (H.social / 1e5) * 0.6 + (s.pol.work === 'w3' ? 0.6 : 0);
  const lossRate = 0.08 + D.hoardNow * 0.5 + (100 - D.quality) / 300 - (g.soft < 0.5 ? 0.05 : 0);
  const losses = Math.max(0, peCost * lossRate);
  D.subsidy = losses * g.soft;
  const uncovered = losses - D.subsidy;
  if (uncovered > 0.05) { const jobs = uncovered * 1e9 / 60000 / 4; L.unemployed += jobs; D.closures += jobs; }
  // council-housing waiting list (model estimate: about 18,000 households with a housing ticket); about 4% of flats are re-let each year
  const placements = (s.h.nychaUnits * 0.04 / 4) + (H.pubDone || 0) * 0.5 + H.social * 0.004 / 4;
  const applicants = 18000 * (0.5 + Math.max(0, H.rentG - 3) * 0.05 + (H.shortage / SHORT0 - 1) * 0.1) / 4 * (1 + (s.h.rentIdx / 100 - 1));
  D.waitlist = Math.max(3000, D.waitlist + applicants - placements);
  D.waitYears = D.waitlist / Math.max(1, placements * 4);
  // subsidised flats: applicants per new subsidised flat (model estimate 30)
  const affordable = Math.max(1500, 5000 + (H.pubDone || 0) * 4 * 0.6);
  D.lottery = 30 * (5000 / affordable) * Math.pow(H.shortage / SHORT0, 0.5);
  // controlled prices create queues; excess demand spills into the private market
  const ctl = (s.pol.food === 'f3' ? 1 : 0) + (s.pol.food === 'f4' ? 1.5 : 0);
  D.queueMin = Math.max(0, ctl * (6 + 70 * Math.min(1, F.shortage * 5)) + (F.stores > 0 ? 3 * Math.min(1, F.stores / 50) : 0));
  D.spill = Math.max(0, (D.waitlist / 18000 - 1) * 0.6) + (s.pol.housing === 'h1' || s.pol.housing === 'h2' ? 0.4 : 0);
  H.rentIdx *= 1 + D.spill * 0.08 / 100;
  // informal economy: grows with controls, taxes and unemployment, shrinks with enforcement and job guarantees
  const informalT = 7 + F.black * 0.08 + ctl * 2 + Math.max(0, unemp - 11.6) * 0.4 + (s.tax.prop[3] / TAX0.prop[3] - 1) * 0.5 + (s.tax.commuter - 3) * 0.8 - D.audit * 2 - Math.min(2, L.jg / 8000);
  D.informal += (Math.max(4, Math.min(30, informalT)) - D.informal) * 0.25;
  // transit: crowding = riders against capacity; capacity grows with signals, buses and BRT
  D.transitCap += (ctx.transitB || 0) * 0.004;
  const ridersIdx = s.tr.rides / 903 * (1 - (D.epidemic > 0 ? 0.35 : 0));
  D.crowd = ridersIdx / (1 + D.transitCap);
  if (s.cx && s.cx.netIdx0) D.crowd = 0.5 * D.crowd + 0.5 * s.cx.netIdx / s.cx.netIdx0;
  const outer = s.bor.filter(b => b.id !== 'MN').reduce((a, b) => a + b.pubUnits, 0) / Math.max(1, s.bor.reduce((a, b) => a + b.pubUnits, 0));
  let tot = 0, pw = 0;
  s.bor.forEach(b => { const m = COMMUTE0[b.id] * (1 - (s.tp && s.tp.cut ? s.tp.cut[b.id] || 0 : 0) - (b.id === 'SI' || b.id === 'QN' || b.id === 'BK' ? progRamp(s, 'ferry') * 0.02 : 0)) * (1 + 0.35 * Math.max(0, D.crowd - 1)) * (1 - Math.min(0.15, D.transitCap * 0.5)) * (b.id !== 'MN' ? 1 + Math.max(0, outer - 0.8) * 0.02 : 1); D.commute[b.id] = m; tot += m * b.pop; pw += b.pop; });
  D.commuteAvg = tot / pw;
  // protest pressure (0–100): queues, rents, commutes, unemployment, cuts, phantom output
  const pT = Math.max(0, D.queueMin * 0.6 + Math.max(0, H.rentG - 4) * 6 + Math.max(0, D.commuteAvg - 30) * 2 + Math.max(0, unemp - 12.5) * 5 + (s.b.savings || 0) * 4 + Math.max(0, 85 - D.quality) * 0.5 + (D.scandal > 0 ? 10 : 0));
  D.protest += (Math.min(100, pT) - D.protest) * 0.35;
  D.supPen = D.protest * 0.06 + Math.max(0, D.commuteAvg - 30) * 0.3 + D.queueMin * 0.05 + Math.max(0, D.waitYears - 5) * 0.05;
  if (D.scandal > 0) D.scandal--;
  if (D.epidemic > 0) D.epidemic--;
  if (ev) {
    if (D.protest > 45 && R() < (D.protest - 40) / 120) rep.events.push({ k: 'bad', t: 'Protests at the Rathaus', d: `Thousands march along the Ring over ${D.queueMin > 15 ? 'queues at city stores' : H.rentG > 5 ? 'rising rents' : D.commuteAvg > 33 ? 'crowded trains and long commutes' : 'job losses'}. City councillors grow nervous.` }), s.support -= 2;
    if (R() < D.leak / 250) { D.scandal = 4; s.support -= 3; rep.events.push({ k: 'bad', t: 'Procurement scandal', d: `Investigators find inflated invoices and no-show contracts in fast-growing programmes. About ${D.leak.toFixed(1)}% of new spending is leaking. Audits reduce this.` }); }
    if (R() < 0.006) { D.epidemic = 4; L.unemployed += L.lf * 0.03; s.fin.recession = Math.max(s.fin.recession, 3); rep.events.push({ k: 'bad', t: 'New epidemic wave', d: 'A respiratory epidemic empties trams and offices for a year: ridership falls by a third, hospitals fill and receipts drop.' }); }
  }
}


// ===== CLIMATE: emissions by sector, Vienna's climate path, 1.5 °C pathway and the city's share of the carbon budget =====
// Start: about 4.0 Mt CO2e a year (from just over 5 Mt in 2005). Split used here (model estimate): electricity 0.5, gas heating
// and other on-site fuels 1.6, transport 1.7, waste 0.2. Vienna's target: −55% per person by 2030 (vs 2005), climate-neutral by 2040.
const GHG2005 = 5.1, GHG2019 = 4.4; // 2019 model estimate
const CLIMATE = {
  ll97: t => { const y = 2027 + t / 4; return y <= 2030 ? 4.0 + (2.9 - 4.0) * (y - 2027) / 3 : 2.9 + (0.3 - 2.9) * Math.min(1, (y - 2030) / 10); },
  // IPCC AR6: global greenhouse gases 43% below 2019 by 2030 and 60% by 2035 in 1.5 °C pathways
  path15: t => { const y = 2027 + t / 4; return y <= 2030 ? 4.0 + (GHG2019 * 0.57 - 4.0) * (y - 2027) / 3 : GHG2019 * 0.57 + (GHG2019 * 0.4 - GHG2019 * 0.57) * Math.min(1, (y - 2030) / 5); },
  // equal per-person share of the remaining global 1.5 °C budget: ~130 Gt CO2 from the start of 2026 × 2.04M / 8.2B people ≈ 32 Mt, minus 2026 (≈ 4 Mt)
  budget0: 32, used2526: 4, embodiedPerHome: 25,
};
function cbInit() { return { elec: 0.12, ev: 0.04, cum: 0, bElec: 0.5, bFuel: 1.6, trans: 1.7, waste: 0.2, emb: 0, left: CLIMATE.budget0 - CLIMATE.used2526, carKm: 1 }; }
function emissions(s, fx, C, rep, ev, R, E, divert) {
  const CB = s.cb || (s.cb = cbInit());
  const yr = s.t / 4;
  // out of gas: district heating and heat pumps replace gas heaters, plus renovation and climate rules
  const effAdd = (C.eff || 0) / 4 * 0.03;
  CB.elec = Math.min(0.95, CB.elec + (0.02 + (fx.elec || 0)) / 4 + effAdd + (s.h.done || 0) / s.h.units * 0.9);
  // electric vehicles: market trend plus the city fleet
  CB.ev = Math.min(0.9, CB.ev + (0.012 + (C.fleet || 0) * 0.03 + progRamp(s, 'evc') * 0.1) / 4);
  // council housing off gas: each €1B ≈ 40,000 flats (≈3.8% of the city's homes)
  CB.elec = Math.min(0.95, CB.elec + (C.nychahp || 0) / 4 * 40000 / UNITS0 * 0.9);
  CB.city = Math.min(0.15, (CB.city || 0) + (C.citybldg || 0) / 4 * 0.15);
  // car traffic: people and jobs, minus transit shift; crowded trains push people into cars
  const jobs = (s.lab.lf - s.lab.unemployed) / (LF0 * (1 - U0()));
  const crowd = s.d ? s.d.crowd : 1;
  CB.carKm = (s.pop / POP0) * Math.pow(jobs, 0.6) * (1 - Math.min(0.25, (s.tr.rides / RIDES0 - 1) * 0.7)) * (1 + Math.max(0, crowd - 1) * 0.25) * (1 + (fx.car || 0)) * (1 + (s.tax.prop[0] / TAX0.prop[0] - 1) * -0.05);
  // electricity: new wind and solar, plus a slowly cleaner Austrian grid
  const grid = Math.max(0.05, (1 - Math.min(0.9, E.cleanShare)) * Math.pow(0.99, yr));
  const load = (E.gwh / GWH0) * (1 + (CB.elec - 0.12) * 0.45);
  const cold = (s.q === 1 && ev && R() < 0.3) ? 1.06 : 1;
  CB.bElec = 0.5 * (grid / 0.65) * load;
  CB.bFuel = Math.max(0.1, 1.6 * (1 - (CB.elec - 0.12) / 0.88) * Math.max(0.35, 1 - E.eff / 1400) * (s.h.units / UNITS0) * cold - (CB.city || 0));
  CB.trans = 1.62 * CB.carKm * (1 - CB.ev) / 0.96 * Math.pow(0.995, yr) + 0.08 * (1 - Math.min(1, (C.fleet || 0) * yr * 0.75));
  CB.trans -= (s.tp ? s.tp.ghg * 0.08 : 0) + progRamp(s, 'ferry') * 0.5;
  CB.waste = 0.2 * (1 - (divert - 33) / 80);
  if (cold > 1) rep.notes.push('A cold winter: buildings burned more gas this quarter.');
  const total = CB.bElec + CB.bFuel + CB.trans + CB.waste;
  // embodied carbon of new homes (materials; not counted in the city inventory)
  CB.emb = (s.h.done || 0) * 4 * CLIMATE.embodiedPerHome / 1e6;
  CB.cum += total / 4;
  CB.left = CLIMATE.budget0 - CLIMATE.used2526 - CB.cum;
  return total;
}


// ===== SAFETY & JUSTICE =====
// Police, courts and prisons are federal in Austria. The city funds prevention, social work and crisis services.
// Starting values: Vienna police 2025 (194,625 reported offences, 15 murders); violent-crime reports ≈31,000 (model estimate:
// about a third of Austria's 88,000); ≈7,000 federal officers; prisons in Vienna ≈2,000 inmates, drug deaths ≈100 a year and
// ≈2,500 completed evictions a year are model estimates. Coefficients: police elasticity of violent crime −0.34, property −0.17
// (Chalfin & McCrary 2018); prevention effect (−5% violent crime per unit at full strength) is an assumption from evaluations of
// youth work and violence interruption; treat it as uncertain.
const JS0 = { felony: 194625, murder: 15, jail: 2000, od: 100, evict: 2500, officers: 7000, beds: 2400, nypd: 0, perOfficer: 75000, jailMarginal: 0 };
function jsInit() { return { felony: JS0.felony, murder: JS0.murder, jail: JS0.jail, od: JS0.od, evict: JS0.evict, officers: JS0.officers, trust: 50, prev: 0, low: 1, viol: 1, prop: 1, cost: 0, supPen: 0, overCap: 0 }; }
function justice(s, fx, P, unempRate) {
  const J = s.js || (s.js = jsInit()); const SF = s.sf;
  P.police = 0;   // the city has no police budget
  const z2 = s.pol.safety === 'z2' ? 1000 * Math.min(1, (s.active.z2 || 0) / 8) : 0;
  const offT = JS0.officers + z2;
  J.officers += (Math.max(4000, offT) - J.officers) * 0.25;
  const dO = J.officers / JS0.officers - 1;
  J.prev += ((P.prevent || 0) * 5 + (fx.prevent || 0) - J.prev) * 0.15;   // prevention reaches full effect after ~1.5 years; €0.1B a year of city prevention ≈ 0.5 units
  const pov = cityPov(s) - (s.k.pov0 || 25), un = unempRate - U0();
  const social = Math.max(0.6, 1 + pov * 0.03 + un * 4);
  const trend = 1;
  const pr = Math.min(3, J.prev);
  const violT = trend * social * (1 - 0.34 * dO) * (1 - 0.05 * pr) * (1 + fx.crime * 2.5) * (1 + ((s.d && s.d.protest) || 0) * 0.002);
  const propT = trend * social * (1 - 0.17 * dO) * (1 - 0.03 * pr) * (1 + Math.max(0, ((s.d && s.d.informal) || 7) - 7) / 100);
  J.viol += (violT - J.viol) * 0.3; J.prop += (propT - J.prop) * 0.3;
  J.murder = JS0.murder * J.viol; SF.shoot = LV('city.viol', 31000) * J.viol; J.felony = JS0.felony * (0.35 * J.viol + 0.65 * J.prop);
  SF.officers = J.officers;
  J.low = Math.max(0.3, 1 + dO * 1.2 + fx.lowlevel);          // index of minor charges and police checks (2026 = 1)
  const jailT = JS0.jail * (0.55 + 0.45 * J.viol) * (0.8 + 0.2 * J.low) * (1 + fx.jail);
  J.jail += (jailT - J.jail) * 0.2;
  J.overCap = Math.max(0, J.jail - JS0.beds);
  const odT = JS0.od * (1 + fx.od) * (1 + pov * 0.02) * (1 + (s.h.shelter - SHELT0) / SHELT0 * 0.1) * (1 - 0.02 * pr);
  J.od += (odT - J.od) * 0.25;
  const evT = JS0.evict * (1 + (s.h.rentG - 3) * 0.05) * (1 + pov * 0.03 + un * 3) * (1 + fx.evict);
  J.evict += (Math.max(0, evT) - J.evict) * 0.3;
  J.trust += (50 + fx.trust - dO * 15 - (J.low - 1) * 10 + J.prev * 2 - (J.viol - 1) * 20 - J.trust) * 0.2;
  J.cost = (P.prevent || 0);
  J.supPen = (J.viol - 1) * 30 - (J.trust - 50) * 0.04;
}


// ===== CITY DETAIL: districts, households, project delivery, hourly grid, U-Bahn lines, firms, heat & floods =====
// Sources and assumptions (Vienna): project delays and overruns, line loads, firm counts, heat deaths and flood exposure by
// district are MODEL ASSUMPTIONS scaled to Vienna; the 23 districts' population, income and vote come from Stadt Wien data.
// Vienna's grid peaks in winter (about 2,050 MW); full heat-pump electrification would add about 1,500 MW at the winter peak (assumption).
const PROJ0 = { late: 0.5, late3: 0.3, ovr: 1.15 };
const SUB_LINES = [
  { id: 'u1', name: 'U1 (Leopoldau–Oberlaa)', r: 320, load: 100, w: { QN: 0.35, MN: 0.35, BX: 0.3 } },
  { id: 'u2', name: 'U2 (Seestadt–Karlsplatz)', r: 180, load: 85, w: { QN: 0.5, MN: 0.5 } },
  { id: 'u3', name: 'U3 (Ottakring–Simmering)', r: 300, load: 98, w: { BK: 0.35, MN: 0.4, BX: 0.25 } },
  { id: 'u4', name: 'U4 (Hütteldorf–Heiligenstadt)', r: 260, load: 92, w: { BK: 0.3, MN: 0.45, SI: 0.25 } },
  { id: 'u6', name: 'U6 (Siebenhirten–Floridsdorf)', r: 280, load: 108, w: { BX: 0.35, BK: 0.2, SI: 0.25, QN: 0.2 } },
  { id: 'tram', name: 'Trams (28 lines)', r: 800, load: 90, w: { MN: 0.4, BK: 0.3, BX: 0.15, SI: 0.15 } },
  { id: 'bus', name: 'Buses', r: 500, load: 85, w: { QN: 0.35, BX: 0.35, BK: 0.2, SI: 0.1 } },
  { id: 'sbahn', name: 'S-Bahn trunk line (ÖBB)', r: 300, load: 105, w: { QN: 0.4, BX: 0.3, MN: 0.3 } },
];
const GRID_SHAPE = {
  sum: [0.66, 0.62, 0.6, 0.59, 0.6, 0.63, 0.68, 0.74, 0.8, 0.85, 0.89, 0.92, 0.95, 0.97, 0.99, 1, 1, 0.99, 0.96, 0.93, 0.89, 0.83, 0.76, 0.7],
  win: [0.7, 0.67, 0.65, 0.64, 0.65, 0.69, 0.78, 0.88, 0.93, 0.92, 0.9, 0.89, 0.88, 0.87, 0.87, 0.88, 0.92, 0.99, 1, 0.98, 0.95, 0.9, 0.83, 0.76],
  heat: [0.75, 0.75, 0.78, 0.8, 0.85, 0.95, 1, 0.95, 0.85, 0.75, 0.68, 0.62, 0.6, 0.6, 0.62, 0.68, 0.78, 0.9, 0.95, 0.92, 0.88, 0.84, 0.8, 0.77],
  ev: [0.5, 0.45, 0.4, 0.35, 0.3, 0.3, 0.3, 0.25, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.25, 0.3, 0.45, 0.7, 0.9, 1, 0.95, 0.85, 0.7, 0.6],
  sol: [0, 0, 0, 0, 0, 0, 0.05, 0.15, 0.35, 0.55, 0.75, 0.9, 1, 0.98, 0.9, 0.75, 0.55, 0.3, 0.1, 0, 0, 0, 0, 0],
};
const WIN0 = 2050, ELEC_WIN = 1500, EV_MW = 500, BIZ0 = 110000;
const BIZ_SECT = [
  { id: 'retail', name: 'Shops, restaurants, personal services', sh: 0.38, sales: 1, rent: 1.2, wage: 1, corp: 0.2 },
  { id: 'prof', name: 'Offices: finance, tech, professional', sh: 0.3, sales: 0.1, rent: 0.8, wage: 0.2, corp: 1.2 },
  { id: 'health', name: 'Health, care and social services', sh: 0.15, sales: 0, rent: 0.5, wage: 0.6, corp: 0.3 },
  { id: 'ind', name: 'Industry, construction, logistics', sh: 0.1, sales: 0.2, rent: 1, wage: 0.5, corp: 0.6 },
  { id: 'other', name: 'Other', sh: 0.07, sales: 0.4, rent: 0.8, wage: 0.6, corp: 0.5 },
];
const TEN = { own: { MN: 0.17, BX: 0.18, BK: 0.2, QN: 0.3, SI: 0.2 }, pubh: { MN: 0.12, BX: 0.3, BK: 0.18, QN: 0.26, SI: 0.19 } };   // owners; council housing (model estimates)
const PROX = { MN: 1, BK: 0.8, SI: 0.7, BX: 0.6, QN: 0.4 };
const CDB = { '01': 'MN', '02': 'MN', '03': 'MN', '04': 'MN', '05': 'MN', '06': 'MN', '07': 'MN', '08': 'MN', '09': 'MN', '10': 'BX', '11': 'BX', '12': 'BX', '23': 'BX', '13': 'BK', '14': 'BK', '15': 'BK', '16': 'BK', '17': 'BK', '18': 'SI', '19': 'SI', '20': 'SI', '21': 'QN', '22': 'QN' };
function normInv(p) { p = Math.min(0.999, Math.max(0.001, p)); const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]; const q = p < 0.02425 ? Math.sqrt(-2 * Math.log(p)) : p > 0.97575 ? Math.sqrt(-2 * Math.log(1 - p)) : null; if (q !== null) { const x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); return p < 0.5 ? x : -x; } const r = p - 0.5, t = r * r; return (((((a[0] * t + a[1]) * t + a[2]) * t + a[3]) * t + a[4]) * t + a[5]) * r / (((((b[0] * t + b[1]) * t + b[2]) * t + b[3]) * t + b[4]) * t + 1); }
function cityTax(tx, inc) { return inc * 0.0075 * (tx.prop[5] / 1.5) + 450 * (tx.prop[1] / 100); }   // housing contribution (worker half) and fees per household
function cityInit(s) {
  const cd = LIVE && LIVE.cd && Object.keys(LIVE.cd).length >= 23 ? LIVE.cd : null;
  const out = { cd: null, hh: null, pr: { started: 0, late: PROJ0.late, late3: PROJ0.late3, ovr: PROJ0.ovr, extraB: 0, avgDelayQ: 14 },
    net: SUB_LINES.map(l => ({ id: l.id, inv: 0, cap: 1, load: l.load })), netIdx0: 0, netIdx: 0,
    gr: null, biz: { n: BIZ0, open: 4950, close: 5200, moved: 400, com: 100, sect: BIZ_SECT.map(x => ({ id: x.id, n: BIZ0 * x.sh, net: 0 })) },
    hz: { heatYr: 0, heatEvent: false, flood: null, flash: null, lastYear: 2027 } };
  const tot = SUB_LINES.reduce((a, l) => a + l.r, 0); out.netIdx0 = out.netIdx = SUB_LINES.reduce((a, l) => a + l.r * l.load, 0) / tot;
  if (cd) {
    const ids = Object.keys(cd).filter(k => cd[k] && cd[k].pop > 0);
    const zs = k => { const v = ids.map(i => cd[i][k] || 0), m = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length) || 1; return i => ((cd[i][k] || 0) - m) / sd; };
    const zp = zs('pov'), zo = zs('o65'), zb = zs('bach');
    const sc = ids.map(i => [i, zp(i) + 0.5 * zo(i) - 0.5 * zb(i)]).sort((a, b) => a[1] - b[1]);
    const hvi = {}; sc.forEach(([i], k) => hvi[i] = 1 + Math.floor(k / sc.length * 5));
    const gpr = {}; ids.forEach(i => { const d = cd[i], b = CDB[i]; gpr[i] = PROX[b] * Math.min(2, d.pov / 25) * (1 - d.bach / 100); });
    const gmax = Math.max(...Object.values(gpr));
    out.cd = {}; ids.forEach(i => { const d = cd[i]; out.cd[i] = { b: CDB[i], pop: d.pop, units: d.units, pov0: d.pov, pov: d.pov, burd: d.burd, crime0: d.crime, crime: d.crime, fp: d.fp || 0, hvi: hvi[i], gp: gpr[i] / gmax, rent: 100, rentG: 3, disp: 0, dispYr: 0, pub: 0, pubRecent: 0, heatD: 0, heatYr: 0, floodHit: 0 }; });
    // synthetic households: 2,500 drawn in proportion to district population (seeded, so every run starts the same)
    let r = 12345; const R = () => (r = r * 16807 % 2147483647) / 2147483647; const gauss = () => { let u = 0, v = 0; while (u === 0) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const P = ids.reduce((a, i) => a + cd[i].pop, 0); const hh = [];
    ids.forEach(i => { const d = cd[i], b = CDB[i], B0 = BOROUGHS.find(x => x.id === b), n = Math.max(2, Math.round(2500 * d.pop / P));
      const med = B0.inc * Math.exp(-0.035 * (d.pov - B0.pov));
      for (let k = 0; k < n; k++) {
        const inc = Math.max(5000, med * Math.exp(0.7 * gauss()));
        const u = R(); const ten = u < TEN.own[b] ? 'own' : u < TEN.own[b] + TEN.pubh[b] ? 'nycha' : R() < 0.6 ? 'stab' : 'mkt';
        const m = 0.3 * Math.exp(normInv(Math.min(0.95, Math.max(0.05, d.burd / 100))) * 0.5);
        const ratio = Math.min(0.9, m * Math.exp(0.5 * gauss()));
        const rent = ten === 'own' ? 0 : ten === 'nycha' ? Math.min(inc * 0.3, 6500) : inc * ratio * (ten === 'stab' ? 0.8 : 1);
        hh.push({ cd: i, b, ten, ten0: ten, inc, inc0: inc, rent, rent0: rent, emp: R() > B0.unemp / 100, emp0: true, disp: 0, left: false, shelter: false, moved: false, old: R() < d.o65 / 100, kids: R() < 0.28 });
      } });
    hh.forEach(h => h.emp0 = h.emp);
    out.hh = hh;
  }
  return out;
}
function cityStep(s, ctx) {
  const X = s.cx || (s.cx = cityInit(s)); const { C, E, H, fx, R, ev, rep, sandbox } = ctx; const P = s.plan;
  const rnd = ev ? R : (() => { let z = (s.t + 7) * 9301 % 233280; return () => (z = (z * 9301 + 49297) % 233280) / 233280; })();
  // --- big projects: delays and cost overruns ---
  const PR = X.pr, capB = Object.keys(C).reduce((a, k) => a + C[k], 0) / 4;
  const strain = Math.max(0, 1 - (ctx.capF || 1)), audit = Math.min(1, (P.audit || 0) / 0.4), info = s.info || 0.8;
  const late = Math.min(0.92, Math.max(0.25, PROJ0.late * (1 + strain * 0.8) * (1 - audit * 0.25) * (1 - (info - 0.8) * 0.5)));
  const late3 = Math.min(0.85, Math.max(0.1, PROJ0.late3 * (1 + strain * 1.0) * (1 - audit * 0.3) * (1 - (info - 0.8) * 0.6)));
  const ovr = Math.max(1.03, PROJ0.ovr * (1 + strain * 0.5) * (1 - audit * 0.08) * (1 - (info - 0.8) * 0.2) * (ev ? 1 + (rnd() - 0.5) * 0.06 : 1));
  const w = PR.started > 0 ? Math.min(0.3, capB / Math.max(1, PR.started)) : 1;
  PR.late += (late - PR.late) * w; PR.late3 += (late3 - PR.late3) * w; PR.ovr += (ovr - PR.ovr) * w;
  PR.started += capB; PR.extraB += capB * (PR.ovr - 1); PR.avgDelayQ = 2 + PR.late * 6 + PR.late3 * 14;
  // --- hourly grid on the summer and winter peak days ---
  const CB = s.cb || { elec: 0.1, ev: 0.03 }; const stor = E.storage || 0, sol = E.solar || 0;
  const elecMW = Math.max(0, (CB.elec - 0.1) / 0.9) * ELEC_WIN * Math.max(0.5, 1 - (E.eff || 0) / 800);
  const evMW = (CB.ev || 0) * EV_MW;
  const shave = (arr) => { if (stor <= 0) return arr; const a = arr.slice(); let left = stor * 4; for (let it = 0; it < 40 && left > 0; it++) { const mx = Math.max(...a), i = a.indexOf(mx); const second = [...a].sort((x, y) => y - x)[1]; const cut = Math.min(stor, mx - second + 50, left); a[i] -= cut; left -= cut; } return a; };
  const sum = shave(GRID_SHAPE.sum.map((f, h) => E.peak * f + evMW * GRID_SHAPE.ev[h] * 0.6 - sol * GRID_SHAPE.sol[h] * 0.7));
  const winBase = WIN0 * (E.peak / 1750);
  const win = shave(GRID_SHAPE.win.map((f, h) => winBase * f + elecMW * GRID_SHAPE.heat[h] + evMW * GRID_SHAPE.ev[h] * 0.6));
  const firmW = E.firm * 1.03 - (sol * 0.25);
  const pS = Math.max(...sum), pW = Math.max(...win);
  X.gr = { sum, win, firmS: E.firm, firmW, peakS: pS, peakW: pW, hS: sum.indexOf(pS), hW: win.indexOf(pW), marginW: firmW - pW, binding: pW > pS ? 'winter' : 'summer' };
  if (s.q === 1 && X.gr.marginW < -40 && ev && !sandbox && rnd() < 0.5) { s.support -= 3; rep.events.push({ k: 'bad', t: 'Winter blackout', d: `On the coldest evening, demand reached ${Math.round(pW)} MW, ${Math.round(-X.gr.marginW)} MW more than firm supply. Heat pumps and chargers add to the winter peak; storage and renovation are the fix.` }); }
  // --- U-Bahn, trams and buses: crowding line by line ---
  let addInv = (C.transit || 0) / 4; const bp = {}; s.bor.forEach((b, i) => bp[b.id] = b.pop / BOROUGHS[i].pop);
  const rideF = (s.tr.rides / RIDES0) * (s.d && s.d.epidemic > 0 ? 0.65 : 1);
  X.net.forEach((n, k) => { const L0 = SUB_LINES[k]; const dem = Object.keys(L0.w).reduce((a, b) => a + L0.w[b] * (bp[b] || 1), 0); n.load = L0.load * rideF * dem / n.cap; });
  while (addInv > 0.001) { const tgt = X.net.filter(n => n.inv < 2).sort((a, b) => b.load - a.load)[0]; if (!tgt) break; const put = Math.min(addInv, 2 - tgt.inv); tgt.inv += put; tgt.cap = 1 + 0.12 * tgt.inv; addInv -= put; }
  const tot = SUB_LINES.reduce((a, l) => a + l.r, 0); X.netIdx = X.net.reduce((a, n, k) => a + SUB_LINES[k].r * n.load, 0) / tot;
  // --- firms: openings, closings and moves out of the city ---
  const Bz = X.biz, tx = s.tax, gcpG = (s.ec.gcp / (X.gcpPrev || s.ec.gcp) - 1) * 4; X.gcpPrev = s.ec.gcp;
  Bz.com *= 1 + (0.02 + gcpG * 0.5) / 4;
  const taxI = { corp: tx.commuter / 3 - 1 + (tx.prop[3] / 2 - 1) * 0.1 + (tx.prop[5] / 1.5 - 1) * 0.3, prop: (tx.corp / 100 - 1) * 0.1, sales: (tx.prop[2] / 8 - 1) * 0.3, wage: fx.wageCost || 0 };
  const climF = (s.ec.climate || 100) / 100, safety = s.js ? s.js.viol - 1 : 0, rec = s.fin && s.fin.recession > 0 ? 1 : 0;
  let O = 0, Cl = 0, M = 0;
  Bz.sect.forEach((x, k) => { const d = BIZ_SECT[k]; const cost = d.corp * taxI.corp * 0.6 + d.rent * ((Bz.com / (100 * Math.pow(1.025, s.t / 4)) - 1) * 0.8 + taxI.prop * 0.3) + d.sales * taxI.sales * 0.5 + d.wage * taxI.wage + safety * 0.4;
    const o = 2300 * d.sh * Math.pow(climF, 1.2) * Math.max(0.3, 1 + (gcpG - 0.02) * 2 - cost * 0.7 - rec * 0.12);
    const c = 2300 * d.sh * Math.max(0.5, 1 + cost * 0.8 + rec * 0.15 - (climF - 1) * 0.5);
    const m = c * Math.min(0.5, 0.08 + Math.max(0, cost) * 0.4);
    x.n += o - c; x.net = o - c; O += o; Cl += c; M += m; });
  Bz.open = O; Bz.close = Cl; Bz.moved = M; Bz.n = Bz.sect.reduce((a, x) => a + x.n, 0);
  s.ec.climate = Math.max(10, Math.min(115, s.ec.climate + Math.max(-0.5, Math.min(0.5, (Bz.open - Bz.close) / 500))));
  // --- districts: rents, displacement, public homes, crime ---
  const yr = s.year; if (yr !== X.hz.lastYear) { X.hz.lastYear = yr; X.hz.heatYr = 0; if (X.cd) Object.values(X.cd).forEach(d => { d.heatYr = 0; d.dispYr = 0; }); }
  if (X.cd) {
    const cds = Object.entries(X.cd); const stabProt = s.pol.housing === 'h0' ? 0.6 : 0.7; const evictCut = fx.evict || 0;
    const need = {}; s.bor.forEach(b => need[b.id] = cds.filter(([, d]) => d.b === b.id).reduce((a, [, d]) => a + d.pop * d.burd, 0));
    const evW = cds.reduce((a, [, d]) => a + d.pop * d.pov, 0);
    // public investment in transit, trees and shorelines raises nearby rents ("green gentrification"); COPA blunts it
    const amenQ = ((C.transit || 0) + (C.cool || 0) + (C.coast || 0)) / 4, copa = copaOn(s);
    if (copa && s.pol.antidisp === 'ad2') H.social += 500;
    cds.forEach(([id, d]) => {
      const bo = s.bor.find(b => b.id === d.b), B0 = BOROUGHS.find(b => b.id === d.b);
      const prevPub = X.pubPrev ? X.pubPrev[d.b] : bo.pubUnits; const add = Math.max(0, bo.pubUnits - prevPub) * d.pop * d.burd / (need[d.b] || 1);
      d.pub += add; d.pubRecent = d.pubRecent * 0.85 + add;
      d.amen = (d.amen || 0) * 0.9 + amenQ * d.pop * d.pov / evW;
      d.rentG = H.rentG * (0.8 + 0.5 * d.gp) - 50 * d.pubRecent / d.units + Math.min(1.5, d.amen * 10) * (copa ? 0.6 : 1);
      d.rent *= 1 + d.rentG / 400;
      const renters = d.units * 0.8;
      const pressure = Math.max(0, d.rentG - 3) / 100;
      const evQ = (s.js ? s.js.evict : 2500) / 4 * d.pop * d.pov / evW;
      const disp = (renters * pressure * 0.25 / 4 * (1 - stabProt) * (0.5 + d.gp) + evQ) * (copa ? (s.pol.antidisp === 'ad2' ? 0.7 : 0.85) : 1);
      d.disp += disp; d.dispYr += disp;
      d.pov = d.pov0 * bo.pov / B0.pov - Math.min(4, d.disp / d.pop * 100 * 0.3);
      d.crime = d.crime0 * (s.js ? 0.55 * s.js.viol + 0.45 * s.js.prop : 1) * Math.sqrt(Math.max(0.3, d.pov / d.pov0));
    });
    X.pubPrev = {}; s.bor.forEach(b => X.pubPrev[b.id] = b.pubUnits);
    X.dispYr = cds.reduce((a, [, d]) => a + d.dispYr, 0);
  }
  // --- heat waves and floods by district ---
  const HZ = X.hz; HZ.heatEvent = !!ctx.heatWave; HZ.flood = null; HZ.flash = null;
  if (s.q === 3 && X.cd) {
    const cds = Object.values(X.cd); const wsum = cds.reduce((a, d) => a + d.pop * Math.pow(d.hvi, 1.5), 0);
    const deaths = (s.clim ? s.clim.heat : 150) * (HZ.heatEvent ? 1.35 : 1);
    cds.forEach(d => { const x = deaths * d.pop * Math.pow(d.hvi, 1.5) / wsum; d.heatYr = x; d.heatD += x; });
    HZ.heatYr = deaths;
  }
  if (ctx.hurricane && X.cd) { const prot = s.clim ? s.clim.protect : 0; const hit = Object.entries(X.cd).filter(([, d]) => d.fp > 0).map(([id, d]) => { const n = d.fp * (1 - prot) * (0.6 + rnd() * 0.4); d.floodHit += n; return [id, n]; }).sort((a, b) => b[1] - a[1]); HZ.flood = { hit: hit.slice(0, 6), total: hit.reduce((a, x) => a + x[1], 0) }; }
  if (ev && !sandbox && s.q === 3 && X.cd && rnd() < 0.06) {
    const sewer = Math.min(1, ((C.water || 0) + (C.coast || 0)) / 4 / 0.3 + (s.wt ? (s.wt.cond - 60) / 200 : 0));
    const cds = Object.entries(X.cd).map(([id, d]) => [id, d.pop * (d.pov / 20) * (d.fp > 0 ? 1.5 : 1)]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const deaths = Math.round(2 * (1 - sewer * 0.6) * (0.3 + rnd()));
    HZ.flash = { hit: cds.map(x => x[0]), deaths };
    s.support -= 1; s.hl.life -= deaths * 0.0005;
    rep.events.push({ k: 'bad', t: 'Cloudburst floods cellars and underpasses', d: `More rain falls in an hour than the sewers can take. Cellars, underpasses and some U-Bahn entrances flood, worst in ${HZ.flash.hit.slice(0, 3).map(cdLabel).join(', ')}${deaths ? `; ${deaths} ${deaths === 1 ? 'person dies' : 'people die'}` : ''}. Sewer upgrades and sponge-city streets reduce the damage (storm Boris flooded the Wien river valley in September 2024).` });
  }
  // --- households: who wins, who loses ---
  if (X.hh) {
    const stabG = s.pol.housing === 'h1' ? 0 : 2.0; const wageG = 0.025 + (fx.wageCost ? fx.wageCost * 0.5 : 0);
    const newPub = s.bor.reduce((a, b) => a + b.pubUnits, 0) - (X.pubTot || 0); X.pubTot = s.bor.reduce((a, b) => a + b.pubUnits, 0);
    const pLottery = Math.min(0.2, Math.max(0, newPub) / 300000);
    let rr = (s.t * 7919 + 17) % 2147483647; const HR = () => (rr = rr * 16807 % 2147483647) / 2147483647;
    X.hh.forEach(h => {
      if (h.left) return;
      const ml = s.oc && s.oc.hhLeave; if (ml && HR() < (h.inc < 30000 ? ml.low : h.inc < 90000 ? ml.mid : ml.high)) { h.left = true; return; }
      const bo = s.bor.find(b => b.id === h.b); const d = X.cd[h.cd];
      if (HR() < 0.06) h.emp = HR() > bo.unemp / 100;
      h.inc *= 1 + wageG / 4;
      if (h.ten === 'mkt') h.rent *= 1 + (d ? d.rentG : H.rentG) / 400; else if (h.ten === 'stab') h.rent *= 1 + stabG / 400; else if (h.ten === 'nycha') h.rent *= 1 + stabG / 400; else if (h.ten === 'pub') h.rent = 0.25 * h.inc;
      if ((h.ten === 'mkt' || h.ten === 'stab') && d) { const pr = d.dispYr > 0 ? (d.dispYr / (d.units * 0.66)) / 4 * (h.ten === 'stab' ? 0.4 : 1.4) * (h.inc < 22000 ? 1.8 : 0.6) : 0;
        if (HR() < pr) { h.disp++; if (HR() < 0.3) h.left = true; else if (h.inc < 15000 && HR() < 0.25) h.shelter = true; else { h.rent *= 1.15; h.moved = true; } } }
      if ((h.ten === 'mkt' || h.ten === 'stab' || h.shelter) && h.inc < 45000 && HR() < pLottery * (h.rent / h.inc > 0.3 || h.shelter ? 2.5 : 0.8)) { h.ten = 'pub'; h.shelter = false; h.rent = 0.25 * h.inc; }
    });
  }
}
function cdLabel(id) { return `${+id}. ${DNAME[id] || ''}`; }
function hhSummary(s) {
  const X = s.cx; if (!X || !X.hh) return null;
  const grp = (name, f) => { const a = X.hh.filter(f); if (!a.length) return null;
    const left = h => h.inc * (h.emp ? 1 : 0.45) - cityTax(s.tax, h.inc) - h.rent, left0 = h => h.inc0 * (h.emp0 ? 1 : 0.45) - cityTax(TAX0, h.inc0) - h.rent0;
    const live = a.filter(h => !h.left); const ch = live.map(h => (left(h) / Math.max(1, left0(h)) - 1) * 100).sort((x, y) => x - y);
    return { name, n: a.length, money: ch.length ? ch[Math.floor(ch.length / 2)] : 0, burden: live.filter(h => h.ten !== 'own' && h.rent / Math.max(1, h.inc) > 0.3).length / Math.max(1, live.filter(h => h.ten !== 'own').length) * 100,
      burden0: a.filter(h => h.ten0 !== 'own' && h.rent0 / Math.max(1, h.inc0) > 0.3).length / Math.max(1, a.filter(h => h.ten0 !== 'own').length) * 100,
      disp: a.filter(h => h.disp > 0).length / a.length * 100, pub: a.filter(h => h.ten === 'pub').length / a.length * 100, left: a.filter(h => h.left).length / a.length * 100, shelter: a.filter(h => h.shelter).length / a.length * 100 }; };
  const incs = X.hh.map(h => h.inc0).sort((a, b) => a - b), t1 = incs[Math.floor(incs.length / 3)], t2 = incs[Math.floor(incs.length * 2 / 3)];
  return { n: X.hh.length, rows: [
    grp('Free-market renters', h => h.ten0 === 'mkt'), grp('Regulated and co-op tenants', h => h.ten0 === 'stab'), grp('Council housing (Gemeindebau)', h => h.ten0 === 'nycha'), grp('Owners', h => h.ten0 === 'own'),
    grp(`Lower third (under €${Math.round(t1 / 1000)}k)`, h => h.inc0 < t1), grp('Middle third', h => h.inc0 >= t1 && h.inc0 < t2), grp(`Top third (over €${Math.round(t2 / 1000)}k)`, h => h.inc0 >= t2),
    grp('Households with someone 65+', h => h.old), grp('Households with children', h => h.kids),
    ...['BX', 'BK', 'MN', 'QN', 'SI'].map(b => grp(BOROUGHS.find(x => x.id === b).name, h => h.b === b)),
  ].filter(Boolean) };
}
// ===== BACK-TEST: murders in Vienna with the justice equations =====
// Actual: completed murders reported by the Vienna police (2023: 19, 2024: 26, 2025: 15). Unemployment: AMS Vienna annual rates,
// rounded (2023 and 2024 are model estimates). With numbers this small, chance dominates: the test mainly shows the model does not drift.
const BACKTEST = { years: [2023, 2024, 2025], murders: [19, 26, 15], unemp: [10.5, 11.0, 11.9] };
function backtest() {
  const B = BACKTEST, u0 = B.unemp[0], m0 = B.murders[0];
  const model = B.years.map((y, i) => m0 * Math.pow(0.98, y - B.years[0]) * (1 + 4 * (B.unemp[i] - u0) / 100));
  const naive = B.years.map(() => m0);
  const mape = a => a.reduce((s, v, i) => s + Math.abs(v - B.murders[i]) / B.murders[i], 0) / a.length * 100;
  const ex = [0, 1, 2];
  const mapeX = a => ex.reduce((s, i) => s + Math.abs(a[i] - B.murders[i]) / B.murders[i], 0) / ex.length * 100;
  return { years: B.years, actual: B.murders, model, naive, mape: mape(model), mapeNaive: mape(naive), mapeNoCovid: mapeX(model), mapeNaiveNoCovid: mapeX(naive) };
}

// ===== LAND: where public homes can be built =====
// Capacities are MODEL ESTIMATES for Vienna's development areas and city land (wohnfonds_wien reserves, council estates that can
// take extra floors, and areas the City Council still has to rezone). Reviews: wohnfonds land goes through its land advisory board
// (a few months), council-estate densification needs the tenants' consent, big areas need a zoning plan voted by the City Council.
const SITES = [
  { id: 'willets', name: 'Nordwestbahnhof (20th district): city share', b: 'SI', homes: 2000, kind: 'approved', extra: 0, lead: 0, opp: 0, src: 'widmung', note: 'The former freight station is zoned for about 6,500 homes; we assume the city and non-profit builders can take 2,000.' },
  { id: 'rezoned', name: 'Zoned land in Seestadt Aspern and Oberes Hausfeld', b: 'QN', homes: 4000, kind: 'asright', extra: 60000, lead: 0, opp: 0, src: 'wohnfonds', note: 'Zoning already allows housing; the city must buy the land or secure it through wohnfonds_wien (extra cost: our estimate for land).' },
  { id: 'lotsBK', name: 'City land reserves, west', b: 'BK', homes: 2500, kind: 'fast', extra: 0, lead: 0, opp: 0.1, src: 'wohnfonds', note: 'Plots held by wohnfonds_wien and city departments in the 13th–17th districts (model estimate).' },
  { id: 'lotsQN', name: 'City land reserves, across the Danube', b: 'QN', homes: 5000, kind: 'fast', extra: 0, lead: 0, opp: 0.1, src: 'wohnfonds', note: 'Floridsdorf and Donaustadt hold most of the city\'s remaining land reserves (model estimate).' },
  { id: 'lotsBX', name: 'Rothneusiedl, first stage (10th district)', b: 'BX', homes: 3000, kind: 'full', extra: 30000, lead: 4, opp: 0.35, src: 'wohnfonds', note: 'A new quarter on farmland at the southern edge, planned around a future U1 extension. Needs a zoning plan; farmers and neighbours object.' },
  { id: 'lotsMS', name: 'Small city plots in the inner districts', b: 'mix', split: { MN: 1, SI: 1 }, homes: 800, kind: 'fast', extra: 40000, lead: 0, opp: 0.2, src: 'wohnfonds', note: 'Gaps, former depots and school sites; small and expensive to build on (model estimate).' },
  { id: 'nychaMN', name: 'Extra floors on council estates, inner and west', b: 'mix', split: { MN: 1, BK: 2 }, homes: 6000, kind: 'nycha', extra: 0, lead: 1, opp: 0.4, src: 'widmung', note: 'Roof extensions and infill on existing Gemeindebau estates (model estimate). Tenants are consulted first.' },
  { id: 'nychaOut', name: 'Extra floors on council estates, south and across the Danube', b: 'mix', split: { BX: 5, QN: 4 }, homes: 9000, kind: 'nycha', extra: 0, lead: 1, opp: 0.4, src: 'widmung', note: 'The large 1960s–80s estates in Favoriten, Simmering, Floridsdorf and Donaustadt have the most room (model estimate). Tenants are consulted first.' },
  { id: 'bmt', name: 'Neu Marx and the Landstraße rail land', b: 'MN', homes: 1500, kind: 'full', extra: 20000, lead: 2, opp: 0.3, src: 'widmung', note: 'Former slaughterhouse and rail land in the 3rd district, now partly offices and media (model estimate).' },
  { id: 'sunny', name: 'A deck over the Westbahn tracks', b: 'BK', homes: 3000, kind: 'full', extra: 400000, lead: 8, opp: 0.3, src: 'widmung', note: 'Homes on a concrete deck over the railway between Westbahnhof and Penzing. A model idea: the deck adds about €400,000 per home.' },
];
const SITE_REVIEW = { approved: 0, asright: 0, fast: 1, nycha: 2, full: 3 };
function ldInit() { const o = {}; SITES.forEach(x => o[x.id] = { st: x.kind === 'approved' || x.kind === 'asright' ? 'ok' : 'idle', q: 0, used: 0, invest: false, appealed: false }); return { sites: o, noLand: 0, useShare: 1, investDue: 0, lastMsg: '' }; }
function siteChance(s, x, st) {
  if (s.mode === 'sandbox') return 1;
  const sup = (s.support - 50) / 100, inv = st.invest ? 0.15 : 0;
  if (x.kind === 'fast') return Math.min(0.98, Math.max(0.3, 0.92 * (1 - x.opp * 0.3) + sup / 2 + inv / 2));
  if (x.kind === 'nycha') return Math.min(0.95, Math.max(0.1, 0.55 + sup + ((s.h.nychaCond || 40) > 50 ? 0.1 : 0) + inv));
  return Math.min(0.97, Math.max(0.05, 0.9 * (1 - x.opp) + sup + inv));
}
function proposeSite(s, id, invest) {
  const L = s.ld || (s.ld = ldInit()); const x = SITES.find(y => y.id === id), st = L.sites[id]; if (!x || !st) return false;
  if (st.st === 'idle' || (st.st === 'no' && !st.appealed && x.kind !== 'nycha')) {
    if (st.st === 'no') { st.appealed = true; st.st = 'appeal'; st.q = s.t + 1; return true; }
    st.st = 'review'; st.q = s.t + SITE_REVIEW[x.kind] + (x.id === 'sunny' || x.id === 'bmt' ? 1 : 0); st.invest = !!invest;
    if (invest) L.investDue += x.homes * 15000 / 1e9; // district package (schools, parks, trams), about €15k per home (assumption)
    return true;
  }
  return false;
}
function sitesStep(s, rep, ev, R) {
  const L = s.ld || (s.ld = ldInit());
  SITES.forEach(x => { const st = L.sites[x.id];
    if ((st.st === 'review' || st.st === 'appeal') && s.t >= st.q) {
      const p = st.st === 'appeal' ? (s.mode === 'sandbox' ? 1 : Math.min(0.9, Math.max(0.1, 0.45 + (s.support - 50) / 100))) : siteChance(s, x, st);
      const ok = ev ? R() < p : p >= 0.5;
      const who = st.st === 'appeal' ? 'The City Council, voting on a revised zoning plan,' : x.kind === 'fast' ? 'The wohnfonds_wien land board' : x.kind === 'nycha' ? 'The estate\'s tenants' : 'The City Council';
      st.st = ok ? 'ok' : 'no';
      if (ev) rep.events.push({ k: ok ? 'good' : 'bad', t: ok ? `Site approved: ${x.name}` : `Site rejected: ${x.name}`, d: ok ? `${who} approved up to ${Math.round(x.homes).toLocaleString('en-US')} public homes here.` : `${who} voted it down.${x.kind === 'full' && !st.appealed ? ' You can bring back a revised plan.' : ''}` });
    } });
}
// spend the public building budget on approved sites, cheapest first; returns homes started and their borough split
function sitesBuild(s, dollars, cost, mat) {
  const L = s.ld || (s.ld = ldInit()); const B0 = dollars; let left = dollars, homes = 0, lead = 0; const byB = { BX: 0, BK: 0, MN: 0, QN: 0, SI: 0 };
  SITES.filter(x => L.sites[x.id].st === 'ok').sort((a, b) => a.extra - b.extra).forEach(x => {
    const st = L.sites[x.id], rem = x.homes - st.used; if (rem <= 0 || left <= 0) return;
    const c = cost + x.extra * mat, n = Math.min(rem, left / c); st.used += n; left -= n * c; homes += n; lead = Math.max(lead, x.lead);
    if (x.b === 'mix') { const tot = Object.values(x.split).reduce((a, b) => a + b, 0); Object.keys(x.split).forEach(k => byB[k] += n * x.split[k] / tot); } else byB[x.b] += n;
  });
  L.useShare = B0 > 0 ? 1 - left / B0 : 1; L.noLand = B0 > 0 ? left / cost : 0;
  return { homes, byB, lead };
}
function sitesCap(s) { const L = s.ld || ldInit(); let ok = 0, rev = 0, idle = 0; SITES.forEach(x => { const st = L.sites[x.id], rem = x.homes - st.used; if (st.st === 'ok') ok += rem; else if (st.st === 'review' || st.st === 'appeal') rev += rem; else if (st.st === 'idle') idle += rem; }); return { ok, rev, idle }; }

// ===== ROADS: cars, parking and a possible city toll =====
// Citywide parking zones since March 2022. Car trips into and within the city: model index (2026 = 600,000 a day).
const ROAD0 = { veh: 600000, k: -Math.log(0.88) / 8, rev: 0 };
function tollNow(s) { return s.pol.road === 'r2' ? 8 : 0; }   // € a day for cars entering the city (model assumption)
function roadStep(s, fx, rep, ev, R) {
  const RD = s.rd || (s.rd = { veh: ROAD0.veh, toll: 0, rev: 0, speed: 1, susp: 0, cit: 0 });
  if (RD.susp > 0) RD.susp--;
  const o = s.pol.road || 'r0'; let toll = RD.susp > 0 ? 0 : tollNow(s);
  R(); if (ev && toll > 0 && s.mode !== 'sandbox' && RD.susp === 0 && R() < 0.03) { RD.susp = 2; toll = 0; rep.events.push({ k: 'bad', t: 'Court pauses the city toll', d: 'Lower Austria and car clubs challenge the toll; the Constitutional Court suspends it while the case runs. Traffic returns for about six months.' }); }
  const popF = s.pop / POP0;
  RD.toll = toll; RD.veh = ROAD0.veh * Math.exp(-ROAD0.k * toll) * popF * (o === 'r1' ? 0.96 : 1) * (o === 'r3' ? 1.04 : 1);
  const d = 1 - RD.veh / (ROAD0.veh * popF);
  RD.cit = o === 'r1' ? 1 : 0;
  RD.rev = RD.veh * 0.45 * 365 * toll * 0.8 / 1e9;
  RD.speed = 1 + 1.5 * d + (RD.cit ? 0.03 : 0);
  fx.car = (fx.car || 0) - 0.25 * d;
  fx.rides = (fx.rides || 0) + 0.25 * d;
  if (s.d) s.d.transitCap += Math.max(0, RD.rev * 0.004 / 4);
}

// ===== SCHOOLS: classrooms and support staff for a growing city =====
// The city builds and runs compulsory-school buildings; teachers are federal staff. Many children arrive during the school year
// (family reunification 2023–25). Share of schools with enough classrooms and support staff: 70% (model estimate).
const SC0 = { comp: 70, tNeed: 2000, sNeed: 20000, seatCost: 60000, tCost: 0.00006 };
const ENROLL0 = 240000;
function scInit() { return { comp: 70, hired: 0, seats: 0, pipe: [{ q: 6, n: 4000 }, { q: 10, n: 4000 }], req: 60, cost: 0, freed: 0, newKids: 0 }; }
function schoolStep(s, C, eff, pubDone, privDone) {
  const SC = s.sc || (s.sc = scInit()); const pol = s.pol.classsize || 'cs0';
  const sy = s.q >= 3 ? s.year : s.year - 1; // school year starting in September
  SC.req = 60;
  const pace = pol === 'cs1' ? 600 : pol === 'cs2' ? 100 : 250; // support staff a year
  const short = Math.max(0, (s.ed.teacherGap || 0) - 600) / 2000;
  SC.hired = Math.min(SC.tNeed || SC0.tNeed, SC.hired + pace / 4 * Math.max(0.3, 1 - short));
  if (C.schools > 0) SC.pipe.push({ q: s.t + 12, n: C.schools / 4 * 1e9 * eff / SC0.seatCost });
  SC.pipe = SC.pipe.filter(x => { if (x.q <= s.t) { SC.seats += x.n; return false; } return true; });
  SC.freed = Math.max(0, ENROLL0 - (s.ed.enroll || ENROLL0));
  SC.newKids += (pubDone + privDone) * 0.2;
  const space = (SC.seats + SC.freed * 0.5 - SC.newKids) / SC0.sNeed, teach = SC.hired / SC0.tNeed;
  SC.comp = Math.max(40, Math.min(100, SC0.comp + 30 * Math.min(Math.max(0, teach), Math.max(0, space) + 0.25)));
  SC.cost = SC.hired * SC0.tCost;
  if (SC.comp < SC.req - 1 && s.mode !== 'sandbox') s.legal += (SC.req - SC.comp) / 100 * 0.3;
}

// ===== HOSPITALS: beds per 1,000 people by area group =====
// Vienna's big hospitals sit in a few districts (AKH in the 9th, Klinik Favoriten, Ottakring, Hietzing, Floridsdorf, Donaustadt).
// Beds per 1,000 by area and the need of 5.5 (including patients from outside Vienna) are MODEL ESTIMATES.
const HP0 = { rate: { MN: 9.0, BX: 4.0, BK: 7.5, QN: 4.5, SI: 3.0 }, need: 5.5, perBed: 1.2e6 };
function hpInit() { const b = {}; BOROUGHS.forEach(x => b[x.id] = HP0.rate[x.id] * x.pop / 1000); return { beds: b, pipe: [], closed: 0, ratio: 1, worst: 'QN' }; }
function hospStep(s, C, eff, rep, ev, R) {
  const HP = s.hp || (s.hp = hpInit());
  if (C.hosp > 0) { const worst = s.bor.slice().sort((a, b) => HP.beds[a.id] / a.pop - HP.beds[b.id] / b.pop)[0].id; HP.pipe.push({ q: s.t + 12, n: C.hosp / 4 * 1e9 * eff / HP0.perBed, b: worst }); }
  HP.pipe = HP.pipe.filter(x => { if (x.q <= s.t) { HP.beds[x.b] += x.n; return false; } return true; });
  const pChance = s.pol.health === 'm2' ? 0.02 : 0.05;
  if (ev && s.mode !== 'sandbox' && R() < pChance) { const b = ['BK', 'QN', 'BX', 'MN'][Math.floor(R() * 4)]; const n = 60 + Math.round(R() * 80); HP.beds[b] = Math.max(0, HP.beds[b] - n); HP.closed += n; rep.events.push({ k: 'bad', t: 'Beds closed for lack of nurses', d: `A city hospital in the ${BOROUGHS.find(x => x.id === b).name} area closes about ${n} beds because it cannot staff them. Waiting lists for operations grow.` }); }
  const old = s.age.s65 / s.pop, need = HP0.need * (1 + (old - 0.17) * 3) * (s.pol.health === 'm2' ? 1.08 : s.pol.health === 'm1' ? 1.03 : 1) * (s.d && s.d.epidemic > 0 ? 1.3 : 1);
  const tot = Object.values(HP.beds).reduce((a, b) => a + b, 0); HP.need = need; HP.total = tot;
  HP.ratio = tot / (need * s.pop / 1000);
  HP.worst = s.bor.slice().sort((a, b) => HP.beds[a.id] / a.pop - HP.beds[b.id] / b.pop)[0].id;
  // a borough short of beds sends half its overflow elsewhere; the rest waits longer in emergency rooms
  HP.short = s.bor.reduce((a, b) => a + Math.max(0, need * b.pop / 1000 - HP.beds[b.id]), 0);
  HP.worstRatio = HP.beds[HP.worst] / (need * s.bor.find(b => b.id === HP.worst).pop / 1000);
  return HP.short / (need * s.pop / 1000) * 0.5 + Math.max(0, 1 - HP.ratio);
}

// ===== RIVER FLOODS AND HEAVY RAIN =====
// The Danube flood defences (New Danube relief channel, 1972–88) are built for a flow of 14,000 m³/s. The growing risk is heavy
// rain and the Wien river. Exposure rises about 1% a year with warming (model assumption); flood and sewer work lowers it.
function flInit() { return { cm: 0, prem: 0, pol: 0, exp: 1, ins: 0 }; }
function seaStep(s) {
  const F = s.fl || (s.fl = flInit()); const yr = s.t / 4;
  F.exp = 1 + 0.01 * yr;
  return F.exp;
}

// ===== REPLAYS: run parts of the model on real episodes =====
// Replays against real Vienna data (see Sources page). Permits: Statistik Austria, dwellings approved in new buildings in Vienna
// (2022: WIFO 13,218; 2023: ≈10,500; 2024: 539 + 8,588 + 18; 2025: 561 + 8,300 + 45, preliminary). Fares: annual pass €365 → €467
// in January 2026; 903M passengers in 2025 (+3.4% on 2024). 2026 ridership is published by Wiener Linien in early 2027.
const REPLAY = {
  permits: { years: [2022, 2023, 2024, 2025], obs: [13218, 10500, 9145, 8906] },
  fare: { years: [2024, 2025, 2026], obs: [873, 903, null], pass: [365, 365, 467] },
};
// The model's private building has no interest-rate channel: replayed with its own drivers (business climate roughly flat), it keeps
// 2022's level. The gap shows what the model cannot explain: the jump in interest rates and building costs from 2022.
function replayPermits() { const R0 = REPLAY.permits; const model = R0.years.map(() => R0.obs[0]); const err = R0.years.slice(1).map((y, i) => Math.abs(model[i + 1] - R0.obs[i + 1]) / R0.obs[i + 1] * 100); return { years: R0.years, obs: R0.obs, model, mape: err.reduce((a, v) => a + v, 0) / err.length }; }
// Fare response from the game's own fare law (back to €365 = +2% riders): about −2% riders for the 2026 rise, on top of trend growth
// (population +1%/yr; the 2025 post-pandemic recovery of +3.4% is not assumed to continue).
function replayFare() { const R0 = REPLAY.fare, cut = 0.02; const pred = Math.round(R0.obs[1] * 1.01 * (1 - cut)); return { years: R0.years, obs: R0.obs, model: [R0.obs[0], R0.obs[1], pred], noRise: Math.round(R0.obs[1] * 1.01), pred }; }

// ===== OPEN CITY, DELIVERY LIMITS, BEHAVIOURAL RESPONSES =====
// Households move in and out as their net gain from city policy changes. Some leavers keep their Vienna job and commute in
// (about 300,000 people commute into Vienna; model estimate). Delivery: building permits, building materials, installers, hiring.
// Responses: regulated flats kept off the market, old buildings that lose money, avoidance that grows after a tax rise
// (Rauh & Shyu 2024 found 45% of a top-earner windfall gone in year one, 61% by year two). Sizes are MODEL ASSUMPTIONS.
const OC0 = { comm: 300000, wh0: 10000, stab: 250000, distress: 0.05, pioc: 4.0, base: 12 };
const PERS_UNIT = POP0 / 960000;
const MIG_M = [0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.06, 0.08, 0.15, 0.2];
function ocA(s, k) { const v = s.A[k]; return v == null ? ASSUME[k].v : v; }
function ocInit() {
  return { u: GROUPS.map(() => 1), flowQ: 0, migYr: 0, migG: GROUPS.map(() => 0), commAdd: 0, leftUnits: 0,
    hire: 1, mat: 1, revBack: 0, revWait: 0, revCap: 0, revDays: 120, revLoad: 1, instQ: [], instWait: 0, instCap: ASSUME.installCap.v / 4, elecTrained: 0,
    wh: OC0.wh0, whExtra: 0, distress: OC0.distress, abandoned: 0, acqMul: 1, val2: 1, maintAdj: 0, gap: OC0.pioc - 3,
    av: { top: 0, corp: 0 }, lostB: 0, hhLeave: { low: 0, mid: 0, high: 0 }, evDist: false };
}
// before production: hiring, materials prices, review and install capacity
function ocPre(s, C, fx) {
  const O = s.oc || (s.oc = ocInit());
  const L = s.lab, ur = L.unemployed / L.lf;
  // agencies hire faster when pay rises and the labour market is slack; 3.5%/quarter ≈ the old 15%/yr growth
  O.hire *= 1 + 0.035 + (s.un.civ - 3) * 0.006 + (ur - U0()) * 0.25;
  // materials and subcontractor prices: about €12B of construction a year in the city (assumption); the plan adds to it
  const phys = ['build', 'nycha', 'storage', 'solar', 'wind', 'eff', 'care', 'cuny', 'water', 'waste', 'coast', 'cool', 'transit'].reduce((a, k) => a + (C[k] || 0), 0);
  const vol = phys / OC0.base;
  const matT = 1 + ocA(s, 'matElast') * vol;
  O.mat += (matT - O.mat) * 0.25;
  // building permits: about 120 days from filing to permit (model assumption); waits grow fast as filings pile up
  O.revCap = ocA(s, 'privPermits') / 4 * ocA(s, 'reviewCap') * Math.pow(O.hire / Math.pow(1.035, s.t + 1), 0.5) * (1 + (L.plannersTrained || 0) / 4000);
  // installers for batteries, rooftop solar and retrofits; energy-trades graduates add about 0.1 MW a year each
  O.instCap = (ocA(s, 'installCap') + O.elecTrained * 0.1) / 4;
  return O;
}
// public homes leave land-use approval, then wait for plan review and permits; waits grow fast as filings pile up
function ocReview(s, H, released, privStart, lag) {
  const O = s.oc, pub = released.reduce((a, x) => a + x.n, 0), retro = ((s.plan.cap.eff || 0) + (s.plan.cap.solar || 0)) * 250;
  const load = (privStart + pub + retro) / Math.max(1, O.revCap);
  O.revDays = Math.min(900, 120 * Math.pow(Math.max(0.6, load), 3));
  O.revLoad = load;
  const dq = Math.round(Math.max(0, O.revDays - 120) / 91);
  O.revWait = dq; O.revBack = dq > 0 ? pub : 0;
  released.forEach(x => H.pipePub.push({ q: s.t + lag + dq, n: x.n, split: x.split }));
}
// batteries, solar and retrofits are paid for, then wait for installers
function ocInstall(s, E, done) {
  const O = s.oc; done.forEach(x => O.instQ.push({ k: x.k, mw: x.mw }));
  let cap = O.instCap;
  while (cap > 0 && O.instQ.length) { const x = O.instQ[0]; const m = Math.min(x.mw, cap); E[x.k] += m; x.mw -= m; cap -= m; if (x.mw <= 0.01) O.instQ.shift(); }
  O.instWait = O.instQ.reduce((a, x) => a + x.mw, 0);
}
// after the quarter: who moves, what landlords and taxpayers do
function ocPost(s, ctx) {
  const O = s.oc; if (!O) return; const { TC, H, ev, rep, R, sandbox } = ctx;
  // 1. households: net yearly gain or loss from your laws, plan and taxes, as % of their resources
  // expectations: a tax package waiting for federal law already counts half, because people move before rates change
  let dist = distribution(s);
  if (s.taxPending && s.taxPending.tx) { const dE = distribution(Object.assign({}, s, { tax: s.taxPending.tx })); dist = dist.map((g, i) => Object.assign({}, g, { netPct: 0.5 * g.netPct + 0.5 * dE[i].netPct })); }
  let units = 0;
  const audit = s.d ? s.d.audit || 0 : 0;
  dist.forEach((g, i) => {
    const m = MIG_M[i] * ocA(s, 'migNet');
    const rate = (g.netPct < 0 ? -g.netPct * m : -g.netPct * m * 0.7) / 100; // + = extra leaving, per year
    O.migG[i] = rate;
    const n = GROUPS[i].units * O.u[i] * rate / 4;
    O.u[i] = Math.max(0.5, O.u[i] * (1 - rate / 4));
    units += n;
    if (n > 0) O.commAdd += n * 0.8 * ocA(s, 'stayWork');
  });
  O.leftUnits += units;
  O.flowQ = -units * PERS_UNIT;
  O.migYr = O.flowQ * 4;
  const avg = (a, b) => O.migG.slice(a, b).reduce((x, y) => x + y, 0) / (b - a);
  O.hhLeave = { low: Math.max(0, avg(0, 4)) / 4, mid: Math.max(0, avg(4, 9)) / 4, high: Math.max(0, avg(9, 11)) / 4 };
  // 2. regulated old buildings: costs (≈4% a year, assumption) against allowed rent increases (federal rent brake)
  const pol = s.pol.housing, infl = ((s.fin && s.fin.inflation) || 0) * 100;
  const allowed = pol === 'h2' ? 2 : rentCap(s.year);
  const taxPush = 0;
  O.gap = OC0.pioc + infl + taxPush - allowed;
  const socialShare = Math.min(0.9, H.social / OC0.stab);
  O.distress = Math.max(0.03, Math.min(0.6, O.distress + 0.006 * O.gap / 4 - socialShare * 0.01 - (O.distress - OC0.distress) * 0.01));
  O.maintAdj = -(O.distress - OC0.distress) * 1.2;
  O.acqMul = Math.max(0.6, 1 - (O.distress - OC0.distress) * 1.5);
  const v2T = 1 - 0.6 * (O.distress - OC0.distress) - (pol === 'h2' ? 0.06 : 0) - (pol === 'h4' ? 0.15 : 0);
  O.val2 += (v2T - O.val2) * 0.05; // class 2 assessments phase in over five years
  if (O.distress > 0.2) { const lost = OC0.stab * (O.distress - 0.2) * 0.004 * (1 - socialShare); O.abandoned += lost; H.units -= lost; H.shortage += lost;
    if (ev && !sandbox && !O.evDist) { O.evDist = true; rep.events.push({ k: 'bad', t: 'Old buildings left to decay', d: `About ${pct0(O.distress)} of regulated old-building flats are now in buildings that lose money. Some owners stop repairs and wait to sell, as in the 1970s. Buying such buildings is cheaper now (about ${Math.round((1 - O.acqMul) * 100)}% below normal prices).` }); } }
  else if (O.distress > 0.16 && ev && !sandbox && R() < 0.08) rep.events.push({ k: 'warn', t: 'Investors sell off regulated old buildings', d: `A large owner puts a portfolio of regulated old buildings up for sale. Costs are rising ${O.gap.toFixed(1)} points a year faster than allowed rents. Tenants report repairs going undone.` });
  // 3. controlled flats taken off the market: kept empty, merged, sold to owner-occupiers
  const whOf = p => { const al = p === 'h1' ? 0 : p === 'h2' ? 2 : rentCap(s.year), gp = OC0.pioc + infl + taxPush - al; return (p === 'h2' ? 700000 : OC0.stab) * (0.004 * Math.max(0, gp - 2) + (p === 'h2' ? 0.03 : 0)); };
  // expectations: owners start emptying and selling flats as soon as a stricter rent law goes to the Nationalrat
  const pendH = s.pending && s.pending.housing, whBase = whOf(pol), whExp = pendH ? 0.5 * whBase + 0.5 * whOf(pendH) : whBase;
  O.antWh = pendH ? Math.max(0, whExp - whBase) : 0;
  const whT = OC0.wh0 + whExp * ocA(s, 'convert') * (1 - 0.4 * audit) * (1 - socialShare * 0.5) - (s.k && s.k.vacBack ? s.k.vacBack : 0);
  const dW = (whT - O.wh) * 0.06; O.wh += dW; H.units -= dW; H.shortage += dW; O.whExtra = O.wh - OC0.wh0;
  // 4. tax avoidance grows for about two years after a rise, then levels off
  const tp = s.taxPending && s.taxPending.tx ? s.taxPending.tx : null, mix = (k, i) => tp ? (i == null ? (s.tax[k] + tp[k]) / 2 : (s.tax[k][i] + tp[k][i]) / 2) : (i == null ? s.tax[k] : s.tax[k][i]);
  const rTop = 1 + mix('mill') * 0.3 + mix('rptt') / 100, rCorp = (mix('commuter') / 3 + mix('prop', 3) / TAX0.prop[3] * 0.1 + mix('prop', 5) / TAX0.prop[5] * 0.3) / 1.4;
  const k = ocA(s, 'avoidLR') * (1 - 0.3 * audit);
  O.av.top += (0.11 * k * Math.log(Math.max(1, rTop)) - O.av.top) * 0.12;
  O.av.corp += (0.10 * k * Math.log(Math.max(1, rCorp)) - O.av.corp) * 0.12;
  O.lostB = O.av.top / (1 - O.av.top) * (TC.pitTop || 0) + O.av.corp / (1 - O.av.corp) * ((TC.parts['Municipal payroll tax'] || 0) + (TC.parts['U-Bahn levy'] || 0));
}
function pct0(x) { return Math.round(x * 100) + '%'; }

// ===== MODEL AUDIT: do overlapping channels count the same thing twice? =====
// Each check runs the model with a channel switched off and compares the combined effect with outside evidence.
function auditChecks() {
  const run = (setup, A, n) => { const s = newGame({ seed: 11 }); s.mode = 'sandbox'; if (A) Object.assign(s.A, A); if (setup) setup(s); for (let i = 0; i < n; i++) step(s, { events: false }); return s; };
  const out = [];
  // 1. top earners: four channels (reported income, growing avoidance, moving away, law-driven flight)
  { const off = { eTop: 0, avoidLR: 0, migNet: 0 }, tax = s => { s.tax.mill = 1.5; };
    const er = n => { const gm = run(tax, off, n).taxNow.total - run(null, off, n).taxNow.total, gr = run(tax, null, n).taxNow.total - run(null, null, n).taxNow.total; return 1 - gr / gm; };
    const e1 = er(4), e2 = er(8);
    out.push({ t: 'Wealth tax: how much of the expected money is lost', model: `${Math.round(e1 * 100)}% after one year, ${Math.round(e2 * 100)}% after two`, ev: 'top-earner taxes: 45% after one year, 61% after two (California 2012); wealth tax bases respond strongly too (Switzerland)', ok: null, note: 'Reported wealth, growing avoidance and moving away together. Vienna only gets its share of a federal tax, so the money at stake is small.', src: 'rauhShyu' }); }
  // 2. baseline migration against 2025
  { const s = run(null, null, 4); const pop0 = POP0, nat = pop0 * 0.0005, dom = s.pop - pop0 - nat;
    out.push({ t: 'Moves in and out with no policy change', model: `${dom < 0 ? '−' : '+'}${Math.round(Math.abs(dom) / 1000)}k a year net`, ev: 'about +22,500 people in 2024, almost all from moves (Statistik Austria)', ok: dom > 5000 && dom < 40000, note: 'The model does not split moves within Austria from moves from abroad.', src: 'pop' }); }
  // 3. policy-driven moves: the support channel overlapped with the new net-gain channel
  { const plan = s => { s.pol.transit = 't2'; s.plan.cap.care = 1; s.pol.health = 'm1'; };
    const all = run(plan, null, 20).pop - run(null, null, 20).pop, noNet = run(plan, { migNet: 0 }, 20).pop - run(null, { migNet: 0 }, 20).pop;
    out.push({ t: 'Free transit, child care and clinics: who moves in', model: `+${Math.round(all / 1000)}k people over five years, ${Math.round((1 - noNet / Math.max(1, all)) * 100)}% through the net-gain channel`, ev: 'no direct evidence found', ok: null, note: 'Fixed: popularity and net gain both pulled people in for the same reason; the popularity channel now counts half as much. The size of the net-gain channel is our assumption; treat the result as an upper estimate.', src: null }); }
  // 4. rent control and supply
  { const b = run(null, null, 20), h = run(s => { s.pol.housing = 'h2'; }, null, 20); const lost = (h.oc.whExtra + h.oc.abandoned) / 700000;
    out.push({ t: 'Rent caps for every flat: flats taken off the market', model: `${(lost * 100).toFixed(1)}% of capped flats in five years`, ev: '15% of covered rental supply in the long run (San Francisco; conversion was easier there)', ok: lost < 0.1, note: 'Fewer new private buildings come on top, through a separate, smaller channel.', src: 'dmq' }); }
  // 5. buildings falling into disrepair vs owners walking away
  { const f = run(s => { s.pol.housing = 'h1'; }, null, 20); const decay = f.h.stabCond < 50;
    out.push({ t: 'Council-rent freeze: poor upkeep and abandonment', model: decay ? 'both channels active' : `upkeep-related losses ${decay ? 'on' : 'not yet triggered'}; ${Math.round(f.oc.abandoned).toLocaleString('en-US')} flats abandoned`, ev: 'should not both count the same buildings', ok: !decay, note: 'Within five years the two do not overlap. Over a longer run they would, and would need a rule to share out the lost flats.', src: null }); }
  // 6. business taxes: reported profits, growing avoidance, firms closing or leaving
  { const off = { eCorp: 0, avoidLR: 0 }, tax = s => { s.tax.commuter = 4; };
    const gm = run(tax, off, 8).taxNow.total - run(null, off, 8).taxNow.total, gr = run(tax, null, 8).taxNow.total - run(null, null, 8).taxNow.total;
    out.push({ t: 'Payroll tax: how much of a rise is lost', model: `${Math.round((1 - gr / gm) * 100)}% after two years`, ev: 'no Vienna estimate found', ok: null, note: 'Three channels: reported profits, growing avoidance, firms closing or leaving. Not checked against evidence yet.', src: null }); }
  return out;
}

// ===== CORE: simulate one quarter =====
function step(s, o = {}) {
  const R = rng(s.seed + s.t * 7919);
  const ev = o.events !== false;
  for (const k in ASSUME) if (s.A[k] == null) s.A[k] = ASSUME[k].v;
  const A = s.A;
  for (let g = 0; s.decision && g < 8; g++) applyDecision(s, s.decision.id, s.decision.def || 'r3');
  const rep = { t: s.t, label: qLabel(s), events: [], notes: [] };
  if (s.q === 2) rgbLeases(s);
  const { fx, flags } = fxAll(s);
  alStep(s, rep, ev, R, s.mode === 'sandbox');
  mtaStep(s, fx, rep, ev, R, s.mode === 'sandbox');
  const suppOpened = progStep(s, 1); tpStep(s, rep, ev, R);
  { const ic = iceStep(s, rep, ev, R, s.mode === 'sandbox'); fx.costMult *= ic.cost; fx.privBuild *= ic.build; }
  const P = s.plan;
  const sandbox = s.mode === 'sandbox';
  roadStep(s, fx, rep, ev && s.mode !== 'sandbox', R);
  sitesStep(s, rep, ev, R);
  const seaExp = seaStep(s);
  const C = (s.b.fcb && !sandbox) ? Object.fromEntries(Object.keys(P.cap).map(k => [k, 0])) : P.cap;
  s.huntsDone = (s.huntsDone || 0) + (C.hunts || 0) / 4;

  // --- the federal level & courts ---
  // The Nationalrat sits all year except in summer; the federal budget and work programme are settled in autumn.
  const sess = sandbox ? 1 : s.q === 1 ? 0.8 : s.q === 2 ? 1.0 : s.q === 3 ? 0.3 : 1.2;
  s.pendAge = s.pendAge || {};
  for (const lawId in s.pending) {
    const optId = s.pending[lawId]; s.pendAge[lawId] = (s.pendAge[lawId] || 0) + 1;
    const chance = sandbox ? 1 : alChance(s, optId, sess);
    const ok = ev ? R() < chance : (sandbox || (s.q === 4 && chance >= 0.15 && s.pendAge[lawId] >= 1));
    if (!ok && ev && !sandbox && s.q === 4) { const pa = alParts(s, optId), AL = alOf(s); AL.off = AL.off || {}; if (pa.G < 0.5 && R() < pa.L * 0.6 && AL.off[optId] !== s.year) { AL.off[optId] = s.year; alBlocked(s, optId, ev, R); } }
    if (ok) { s.pol[lawId] = optId; delete s.pending[lawId]; delete s.pendAge[lawId]; rep.events.push({ k: 'good', t: 'The Nationalrat approves', d: `Parliament passed the federal law for "${optName(lawId, optId)}". It takes effect this quarter.` }); }
  }
  if (s.taxPending) {
    const tp = s.taxPending; tp.age = (tp.age || 0) + 1;
    const hard = tp.tx.commuter > s.tax.commuter ? 0.4 : 1;
    const tkey = tp.tx.commuter > s.tax.commuter ? 'commuter' : 'tax';
    const chance = sandbox ? 1 : alChance(s, tkey, sess) * 1.2;
    const ok = ev ? R() < chance : (sandbox || (s.q === 4 && chance >= 0.12));
    if (ok) {
      const full = sandbox || !ev || R() < 0.6;
      const nt = JSON.parse(JSON.stringify(s.tax));
      TAXDEF.filter(d => d.who === 'albany').forEach(d => { const cur = d.i != null ? s.tax[d.g][d.i] : s.tax[d.g]; const want = d.i != null ? tp.tx[d.g][d.i] : tp.tx[d.g]; const v = full ? want : (d.g === 'pat' ? want : cur + (want - cur) / 2); if (d.i != null) nt[d.g][d.i] = v; else nt[d.g] = v; });
      s.tax = nt; s.taxPending = null;
      rep.events.push({ k: full ? 'good' : 'warn', t: full ? 'The Nationalrat passes your tax package' : 'The Nationalrat passes a watered-down tax package', d: full ? 'The federal coalition agreed to the tax changes you asked for. They apply from this quarter.' : 'The coalition met you halfway: each requested change was cut in half.' });
    } else if (ev && s.q === 4 && R() < 0.35) { s.taxPending = null; rep.events.push({ k: 'bad', t: 'The federal government rejects your tax package', d: 'The coalition agreed its budget without your request. ÖVP and NEOS say there will be no new federal taxes. You can ask again.' }); }
  }
  LAWS.forEach(l => { const o2 = optOf(s, l.id); s.active[o2.id] = (s.active[o2.id] || 0) + 1; });
  s.legal = Math.max(0, s.legal * 0.85 + fx.legal);
  if (!sandbox && ev && !s.lost) {
    let worst = null; LAWS.forEach(l => { const o2 = optOf(s, l.id); const lg = (o2.fx || {}).legal || 0; if (lg > 0 && (!worst || lg > worst.lg)) worst = { l, o2, lg }; });
    if (worst && s.active[worst.o2.id] > 1 && R() < worst.lg / 30 + s.legal / 400) {
      s.pol[worst.l.id] = worst.l.opts[0].id;
      rep.events.push({ k: 'bad', t: 'Court strikes down a law', d: `The Constitutional Court struck down "${worst.o2.name}". The policy reverts to "${worst.l.opts[0].name}". Money already spent is lost.` });
      s.support -= 2; s.ec.climate -= 1;
    }
  }

  // --- planning information quality ---
  const meth = optOf(s, 'method');
  s.methodQ = s.pol.method === s._lastMethod ? s.methodQ + 1 : 1; s._lastMethod = s.pol.method;
  let infoT = fx.info;
  if (meth.fx.infoRamp) infoT = 0.5 + (fx.info - 0.5) * Math.min(1, s.methodQ / meth.fx.infoRamp);
  infoT += Math.min(0.08, (s.lab.plannersTrained || 0) / 40000);
  s.info = s.info + (infoT - s.info) * 0.4;
  const noise = (1 - s.info) * 0.25 * fx.noise;
  const exec = () => ev ? 1 + (R() * 2 - 1) * noise : 1;
  const F0 = s.fin;
  const OC = ocPre(s, C, fx);
  const lawLoad = LAWS.filter(l => s.pol[l.id] !== l.opts[0].id).length * 0.1;
  const load = Object.keys(C).reduce((a, k) => a + C[k], 0) + Math.max(0, fx.op) + lawLoad;
  s.adminCap = A.adminCap * OC.hire + (s.lab.plannersTrained || 0) / 5000;
  const capF = load > s.adminCap ? Math.pow(s.adminCap / load, 0.35) : 1;
  s.capUse = load / s.adminCap * 100;
  if (capF < 0.97) rep.notes.push(`City departments are overloaded: the plan asks them to run €${load.toFixed(2)}B/yr of new work, about ${Math.round(s.capUse)}% of what they can absorb. Projects slip and waste rises. Train planners or phase the plan in.`);
  const hrF = hrStep(s, fx);
  const DP = deepPre(s, fx, P, rep, ev, R);
  fx.costMult *= DP.costMul;
  const eff = hrF * DP.effMul * (0.72 + 0.28 * s.info) * capF * (F0.wtr > 0 ? 0.95 : 1) / Math.pow(s.cx && s.cx.pr ? s.cx.pr.ovr / 1.06 : (A.overrun > 0 ? A.overrun : 1), 0.5);
  const effK = eff / OC.mat;
  if (F0.wtr > 0) F0.wtr--;

  // --- demography (age groups) ---
  const G = s.age;
  const births = s.pop * 0.0093 / 4, deaths = s.pop * 0.0083 / 4;
  const a04 = G.k04 / 20, a517 = G.k517 / 52, a1864 = G.a1864 / 240;
  G.k04 += births - a04; G.k517 += a04 - a517; G.a1864 += a517 - a1864 - deaths * 0.25; G.s65 += a1864 - deaths * 0.75;

  // --- labor & training ---
  const L = s.lab;
  let trainCost = 0;
  const capSeats = trainCap(s, fx); let asked = 0; TRAIN.forEach(tp => { if (!tp.short) asked += P.train[tp.id]; });
  const scale = asked > capSeats ? capSeats / asked : 1; s.trainScale = scale;
  if (scale < 1) rep.notes.push(`Training: you asked for ${Math.round(asked).toLocaleString('en-US')} seats a year but the training colleges can only run ${Math.round(capSeats).toLocaleString('en-US')}. Invest in training colleges or make adult training free.`);
  TRAIN.forEach(tp => { const n = P.train[tp.id] / 4 * (tp.short ? 1 : scale); if (n > 0) { L.trainees.push({ due: s.t + tp.qtrs, n, to: tp.to, id: tp.id }); trainCost += n * tp.cost / 1e9; } });
  L.trainees = L.trainees.filter(x => {
    if (x.due <= s.t) {
      const n = x.n * (0.8 + 0.2 * s.info);
      L.sectors[x.to] += n;
      const u = Math.min(L.unemployed * 0.4, n * 0.6); L.unemployed -= u;
      const rest = n - u; L.sectors.retail -= rest * 0.5; L.sectors.leis -= rest * 0.5;
      if (x.id === 'elec') OC.elecTrained += n;
      if (x.id === 'plan') L.plannersTrained = (L.plannersTrained || 0) + n;
      if (x.id === 'teach') s.ed.teacherGap = Math.max(-5000, s.ed.teacherGap - n);
      if (x.id === 'ece') s.cc.educators = (s.cc.educators || 0) + n;
      if (x.id === 'aide') s.el.aides = Math.max(s.el.aides, Math.min(s.el.aides + n, (s.el.need || s.age.s65 * s.A.aideRatio) * 1.05));
      return false;
    }
    return true;
  });
  const climT = 100 + fx.climate * 8 * A.climateResp - (s.legal > 10 ? (s.legal - 10) * 1.5 : 0);
  s.ec.climate = Math.max(10, Math.min(115, s.ec.climate + (climT - s.ec.climate) * 0.15));
  const flightQ = fx.flight * A.flight / 100 + (s.ec.climate - 100) / 4000;
  s.ec.top = Math.max(15, s.ec.top * (1 + flightQ) + (100 - s.ec.top) * (fx.flight === 0 ? 0.01 : 0));
  const finDrift = (s.ec.top - 100) / 100 * 0.08 + (s.ec.climate - 100) / 100 * 0.04;
  ['fin', 'info', 'prof'].forEach(k => { const target = SECTORS.find(x => x.id === k).jobs * 1000 * (1 + finDrift * (k === 'fin' ? 3 : 1.5)); L.sectors[k] += (target - L.sectors[k]) * 0.15; });
  if (flags.nationalize) { L.sectors.fin *= 0.97; }
  // child care seats → parents join the labor force
  const CC = s.cc;
  if (C.care > 0) { const n = C.care / 4 * 1e9 / A.seatCost * effK * exec(); CC.pipe.push({ q: s.t + 4 + fx.lag, n }); }
  CC.pipe = CC.pipe.filter(x => { if (x.q <= s.t + 1) { CC.newSeats += x.n; CC.seats += x.n; return false; } return true; });
  const cNeed = careNeed(s, flags);
  const eduNeed = CC.newSeats / 7, eduHave = (CC.educators || 0) + 300; // existing slack ≈ 300 educators (assumption)
  const staffed = Math.min(1, eduHave / Math.max(1, eduNeed));
  const usable = CC.seats - CC.newSeats * (1 - staffed);
  CC.coverage = Math.min(1, usable / cNeed); CC.need = cNeed; CC.usable = usable;
  if (staffed < 0.95) rep.notes.push(`Kindergarten: ${Math.round((1 - staffed) * CC.newSeats).toLocaleString('en-US')} new places sit empty for lack of educators. Train kindergarten educators.`);
  const lfpT = Math.max(0, usable - 62000) * 0.5 / s.age.a1864 * 100; // pts of participation
  L.lfpBoost += (lfpT - L.lfpBoost) * 0.25;
  const lfNow = s.age.a1864 * (LF0 / 1330000) * (1 + L.lfpBoost / 80);
  const newEntrants = lfNow - L.lf; L.lf = lfNow; L.unemployed += newEntrants * 0.35; L.sectors.health += newEntrants * 0.2; L.sectors.other += newEntrants * 0.45;
  L.sectors.health *= 1.0025;
  const uTarget = L.lf * (U0() + (100 - s.ec.climate) * 0.0006 + Math.max(0, 1 - L.sectors.fin / 55000) * 0.05 + (s.fin.recession > 0 ? 0.02 : 0));
  L.unemployed += (uTarget - L.unemployed - L.jg) * 0.15;
  L.unemployed = Math.max(L.lf * 0.025, L.unemployed);
  if (flags.jg) { const fr = L.lf * 0.03; const hire = Math.max(0, L.unemployed - fr); L.jg += hire; L.unemployed -= hire; L.jg = Math.max(0, L.jg - Math.max(0, L.lf * 0.03 - L.unemployed)); }
  else if (L.jg > 0) { L.unemployed += L.jg * 0.6; L.jg = 0; }
  const jgCost = L.jg * A.jgCost / 1e9;
  L.morale = Math.max(0.75, Math.min(1.08, L.morale + fx.morale - (s.f.shortage > 0.03 ? 0.004 : 0) - (s.e.blackout ? 0.003 : 0) + (1 - L.morale) * 0.05));
  const unempRate = L.unemployed / L.lf;

  // --- housing ---
  const H = s.h;
  H.cost = A.unitCost * H.costIdx * fx.costMult * OC.mat;
  const resWorkers = 0.45 * L.sectors.constr + L.jg * 0.15;
  const inPipe = H.pipePriv.reduce((a, x) => a + x.n, 0) + H.pipePub.reduce((a, x) => a + x.n, 0);
  const room = Math.max(0, resWorkers / A.workersPerUnit - inPipe);
  let privStart = A.privPermits / 4 * fx.privBuild * Math.pow(s.ec.climate / 100, 1.5) * (1 + Math.max(0, (2 - H.vacancy)) * 0.05);
  const SB = sitesBuild(s, C.build / 4 * eff * 1e9, H.cost, OC.mat);
  let pubStart = SB.homes * exec();
  const buildUse = s.ld.useShare;
  if (C.build > 0 && buildUse < 0.95) rep.notes.push(`Land: ${Math.round((1 - buildUse) * 100)}% of the public building budget has no approved site and is not spent. Propose sites under Plan & balances → Where to build.`);
  const DD = s.d; const hung = 1 + DD.hunger * DD.peWeight;
  const totalStart = privStart + pubStart * hung;
  if (totalStart > room) {
    const over = totalStart / Math.max(1, room);
    H.costIdx *= 1 + Math.min(0.03, (over - 1) * 0.01);
    const k = room / totalStart; privStart *= k; const want = pubStart; pubStart *= k; DD.stalled += want - pubStart;
    rep.notes.push(`Construction capacity is the bottleneck: not enough trained workers for all planned starts. ${Math.round(DD.stalled).toLocaleString('en-US')} public homes are paid for but stalled. Costs are rising.`);
  } else {
    H.costIdx *= 1.006;
    if (DD.stalled > 0) { const rel = Math.min(DD.stalled, (room - totalStart) / hung); pubStart += rel; DD.stalled -= rel; }
  }
  DD.stalledB = DD.stalled * A.unitCost * H.costIdx / 1e9;
  const lag = 8 + fx.lag;
  H.pipePriv.push({ q: s.t + lag, n: privStart });
  // expectations: when a law that would cut private building is waiting in the Nationalrat, developers file early so their projects
  // fall under the old rules (calibrated on New York's 421-a expiry in 2022, where a 25% drop in viable starts brought a filing rush).
  { const EX = s.ex || (s.ex = { pend: {}, opt: {}, repay: 0, rushQ: 0, rushTot: 0, repaid: 0 }); EX.rushQ = 0;
    for (const lawId in s.pending) { const law = LAWS.find(l => l.id === lawId); const o = law.opts.find(x => x.id === s.pending[lawId]), cur = optOf(s, lawId);
      const f1 = (o.fx || {}).privBuild ?? 1, f0 = (cur.fx || {}).privBuild ?? 1, drop = Math.max(0, (f0 - f1) / f0), age = s.pendAge[lawId] || 0;
      if (drop > 0 && age <= 2) { const tot = Math.min(A.privPermits * 3, A.privPermits * 8.5 * drop) * Math.pow(s.ec.climate / 100, 1.5), part = tot / 2;
        EX.pend[lawId] = (EX.pend[lawId] || 0) + part; EX.opt[lawId] = o.id; EX.rushQ += part; EX.rushTot += part;
        H.pipePriv.push({ q: s.t + lag + 2, n: part });
        if (age <= 1 && ev && !sandbox) rep.events.push({ k: 'warn', t: 'Developers rush to file', d: `With "${o.name}" waiting in the Nationalrat, developers file plans for about ${Math.round(part).toLocaleString('en-US')} homes this quarter to get in under the old rules.` }); } }
    for (const lawId in EX.pend) if (!s.pending[lawId]) { if (s.pol[lawId] !== EX.opt[lawId]) EX.repay += EX.pend[lawId]; delete EX.pend[lawId]; delete EX.opt[lawId]; }
    if (EX.repay > 1) { const r = Math.min(EX.repay, EX.repay / 4 + 1); EX.repay -= r; EX.repaid += r; H.pipePriv.push({ q: s.t + lag, n: -Math.min(r, privStart * 0.9) }); } }
  const wSum = s.bor.reduce((a, b) => a + b.w, 0) || 1;
  // public homes first pass land approval: wohnfonds land board or a City Council zoning vote
  H.pipeAppr = H.pipeAppr || [];
  const sbT = Object.values(SB.byB).reduce((a, b) => a + b, 0) || 1;
  H.pipeAppr.push({ q: s.t + 1 + SB.lead + fx.lag, n: pubStart, split: s.bor.map(b => SB.homes > 0 ? SB.byB[b.id] / sbT : b.w / wSum) });
  const relA = []; H.pipeAppr = H.pipeAppr.filter(x => { if (x.q <= s.t) { relA.push(x); return false; } return true; });
  ocReview(s, H, relA, privStart, lag);
  let privDone = 0, pubDone = 0;
  H.pipePriv = H.pipePriv.filter(x => { if (x.q <= s.t + 1) { privDone += x.n; return false; } return true; });
  H.pipePub = H.pipePub.filter(x => { if (x.q <= s.t + 1) { pubDone += x.n; s.bor.forEach((b, i) => { b.pubUnits += x.n * x.split[i]; b.units += x.n * x.split[i]; }); return false; } return true; });
  s.bor.forEach(b => b.units += privDone * ({ BK: 0.13, QN: 0.35, MN: 0.12, BX: 0.3, SI: 0.1 }[b.id]));
  if (flags.acquire && C.acq > 0) { H.social += C.acq / 4 * 1e9 / (A.acqCost * OC.acqMul) * eff; }
  if (flags.seize) { H.social += 60000; }
  const nychaGap = (0.5 + C.nycha * effK - 0.6) * 4.5;   // Wiener Wohnen spends ≈€0.5B a year; ≈€0.6B would keep condition steady (assumption)
  H.nychaCond = Math.max(0, Math.min(100, H.nychaCond + nychaGap * 0.9));
  const nychaLost = H.nychaCond < 35 ? (35 - H.nychaCond) * 10 : 0;
  H.stabCond = Math.max(10, Math.min(90, H.stabCond + fx.maint + (H.social > 0 ? 0.05 : 0) + OC.maintAdj));
  const decay = 300 + nychaLost + Math.max(0, 50 - H.stabCond) * 15;
  const netUnits = privDone + pubDone - decay;
  H.units += netUnits; H.done = privDone + pubDone; H.pubDone = pubDone;
  schoolStep(s, C, effK, pubDone, privDone);
  H.shortage = Math.max(0, H.shortage + s.popGrowth / 2.0 + A.hhForm / 4 - netUnits);
  H.vacancy = Math.max(0.4, Math.min(7, 2.5 + (SHORT0 - H.shortage) / 10000));
  const rentG = 3 + (2.5 - H.vacancy) * 1.2 + fx.rentG - (H.social / H.units) * 6;
  H.rentIdx *= 1 + rentG / 400; H.rentG = rentG;
  H.rentPolicy = (H.rentPolicy || 0) + (-fx.rentG + (H.social / H.units) * 6) / 4;
  const ppT = A.passThrough * (0.08 * (s.tax.prop[1] / TAX0.prop[1] - 1) + 0.02 * (s.tax.corp / TAX0.corp - 1));   // fees and property tax reach renters through service charges
  H.rentIdx *= (1 + ppT) / (1 + (H.propPass || 0)); H.rentPolicy -= (ppT - (H.propPass || 0)) * 100; H.propPass = ppT;
  const homelessUnits = pubDone * P.homeless / 100 + Math.min(H.social * 0.002, 500);
  const inflow = Math.max(800, 1600 * (1 + (rentG - 3) * 0.06) * (1 + (s.f.insec - INSEC0)) + (s.migrants || 0) + ((s.js ? s.js.evict : 2500) - 2500) / 4 * 0.6 + (fx.shIn || 0) * Math.min(1, (s.t + 1) / 4) - progRamp(s, 'prevhb') * 15000 / 4);
  const outflow = 1580 + homelessUnits * 2.0 + (flags.acquire || flags.seize ? 60 : 0) + (fx.shOut || 0) * Math.min(1, (s.t + 1) / 4);
  H.shelter = Math.max(2500, H.shelter + (inflow - outflow) * exec() * 0.5 - suppOpened * 0.5);
  // rough sleeping: pressure on homeless services, minus low-threshold beds and Housing First flats (half go to people from the street)
  const PG = s.pg || { beds: 0 }; const bedsGain = PG.beds - (PG.bedsPrev || 0); PG.bedsPrev = PG.beds;
  H.street = Math.max(100, H.street * (1 + (inflow - outflow) / 40000) - bedsGain * 0.6 - suppOpened * 0.5);
  s.migrants = 0;

  // --- food ---
  const F = s.f;
  const storesCap = fx.storesCap;
  let storeCost = 0;
  if (storesCap > 0) {
    const want = storesCap === 5 ? Math.max(0, 5 - F.stores - F.storePipe.length) : (C.stores / 4) * 1e9 / 6e6 * eff;
    const n = Math.floor(want + ((want % 1) > (ev ? R() : 0.5) ? 1 : 0));
    const PILOT = [];
    const pilot = false;
    for (let i = 0; i < n; i++) { const k = F.stores + F.storePipe.length; const pq = pilot && PILOT[k] ? PILOT[k] : null; F.storePipe.push({ q: pq ? Math.max(s.t + 1, pq[0]) + fx.lag : s.t + 6 + fx.lag, b: pq ? pq[1] : pickBorough(s, R) }); storeCost += 0.006; }
  }
  F.storePipe = F.storePipe.filter(x => { if (x.q <= s.t + 1) { F.stores++; s.bor.find(b => b.id === x.b).stores++; return false; } return true; });
  const storeOps = F.stores * 0.001;
  const covered = Math.min(0.9, F.stores * A.storeReach / s.pop);
  F.priv = Math.max(0.55, Math.min(1, F.priv + fx.privFood / 100 + (fx.privFood === 0 ? (1 - F.priv) * 0.3 : 0)));
  const pubFood = covered * 0.25;
  const supply = F.priv * (1 - pubFood * 0.2) + pubFood;
  F.shortage = Math.max(0, 1 - supply) * exec();
  F.black = Math.max(0, F.black * 0.8 + fx.black * 0.5 + F.shortage * 30);
  const povF = cityPov(s) / (s.k.pov0 || 25);
  let insT = INSEC0 * povF * (1 + (H.rentIdx / 100 - 1) * 0.5) * (1 + fx.foodPrice) - covered * INSEC0 * 0.35 + F.shortage * 0.8 + (s.snapCut || 0) + snapInsec(s) - progRamp(s, 'efood') * 0.25;
  if (flags.ration) insT = Math.min(insT, 0.03 + F.shortage * 0.5);
  F.insec = Math.max(0.01, F.insec + (insT - F.insec) * 0.35);

  // --- energy ---
  const E = s.e;
  const ec = fx.energyCost * (2 - eff) * OC.mat;
  ['storage', 'solar', 'wind', 'eff'].forEach(k => {
    const b = C[k] / 4; if (b <= 0) return;
    const per = { storage: A.storageCost, solar: 1.0e6, wind: A.windCost, eff: A.effCost }[k];
    const lagQ = { storage: 4, solar: 2, wind: 12, eff: 3 }[k];
    E.pipe.push({ q: s.t + lagQ + fx.lag, k, mw: b * 1e9 / (per * ec) * exec() });
  });
  const instDone = []; E.pipe = E.pipe.filter(x => { if (x.q <= s.t + 1) { if (x.k === 'wind') E[x.k] += x.mw; else instDone.push(x); return false; } return true; });
  ocInstall(s, E, instDone);
  E.peak += A.peakGrowth / 4;
  E.firm = 2300 + E.storage * 0.9 + E.solar * 0.25 + E.wind * 0.25 + E.eff;
  const heat = (s.q === 3 && ev && R() < 0.35) ? 1.04 : 1;
  if (heat > 1) rep.events.push({ k: 'warn', t: 'Heat wave', d: 'A heat wave pushes peak demand about 4% above normal.' });
  E.margin = E.firm - E.peak * heat;
  E.blackout = E.margin < -40 && s.q === 3 && (!ev || R() < 0.5);
  if (E.blackout && ev) rep.events.push({ k: 'bad', t: 'Rolling blackouts', d: `Supply fell ${Math.round(-E.margin)} MW short of peak demand. Wiener Netze cut power to parts of the city.` });
  E.gwh = GWH0 * (s.pop / POP0) - E.eff * 2.5;
  E.cleanShare = 0.35 + (E.solar * 1.0 + E.wind * 2.2) / E.gwh;   // hydro and Austrian renewables already supply about a third (assumption)
  // --- water & waste ---
  const W = s.wt;
  W.cond = Math.max(0, Math.min(100, W.cond + (C.water * effK * 8 - 0.25) / 4 * 4));
  W.breaks = 600 * (1 + (50 - W.cond) / 60);
  W.mgd = LV('city.water', 380) * (s.pop / POP0) - E.eff * 0.004;
  W.bill *= 1 + (0.025 + C.water / 0.3 * 0.25) / 4 + (s.tax.prop[1] / (W.fee0 || (W.fee0 = s.tax.prop[1])) - 1);   W.fee0 = s.tax.prop[1];
  const WS = s.ws;
  WS.inv += C.waste / 4 * effK;
  WS.divert = Math.min(60, 33 + WS.inv * 30);
  WS.tons = 1.0 * (s.pop / POP0) * (1 - (WS.divert - 33) / 100);
  const wasteSave = (1.0 - WS.tons) * 0.1; // €100 per ton burned (assumption), €B/yr
  E.ghg = emissions(s, fx, C, rep, ev, R, E, WS.divert);
  E.price *= 1 + (0.03 - (fx.energyCost < 1 ? (1 - fx.energyCost) * 0.4 : 0)) / 4;

  // --- transit, health, education, elder care, safety ---
  s.tr.rides += (RIDES0 * Math.pow(s.pop / POP0, 0.8) * (1 + fx.rides) - s.tr.rides) * 0.25;
  const healthNeed = 125000 * 1.01 + fx.healthNeed;
  const healthGap = Math.max(0, healthNeed - L.sectors.health) / healthNeed;
  const EL = s.el; EL.aides *= 1 + 0.0025 + fx.aideGrow; EL.need = s.age.s65 * A.aideRatio; EL.ratio = EL.aides / EL.need;
  const bedGap = hospStep(s, C, effK, rep, ev && !sandbox, R);
  s.hl.life -= bedGap * 0.12 / 4;
  s.hl.life += (fx.life * (1 - healthGap * 5) + ((s.k.pov0 || 25) - cityPov(s)) * 0.004 - (F.insec - INSEC0) * 0.3 - (H.shelter - SHELT0) / SHELT0 * 0.02 - (s.js ? (s.js.od / JS0.od - 1) * 0.08 + (s.js.viol - 1) * 0.04 : 0) + 0.03 - Math.max(0, 1 - EL.ratio) * 0.15) / 4 * exec();
  s.ed.enroll = ENROLL0 * (s.age.k517 / 255000);
  s.cu.capInv += C.cuny / 4 * effK;
  s.cu.enroll = 30000 * (fx.cunyCap ? 1.12 : 1) * Math.pow(1.01, s.t / 4);
  justice(s, fx, P, unempRate);

  // --- economy ---
  s.ec.gcp = calcGCP(s) * (s.d ? s.d.prodMul || 1 : 1);
  s.ec.exportsB = calcTrade(s).exp;
  s.ec.importsB = s.ec.imp0 * (s.pop / s.ec.pop0) * (1 - (E.cleanShare || 0) * 0.05);
  const povDelta = (unempRate - U0()) * 40 + (H.rentG - 3) * 0.15 - L.lfpBoost * 0.4 - (L.jg / L.lf) * 25 + (s.snap ? s.snap.cutShare * 20 : 0);
  s.bor.forEach((b, i) => { const base = BOROUGHS[i].pov; b.pov += ((base + povDelta * (base / 25)) - b.pov) * 0.2; b.unemp = BOROUGHS[i].unemp * (unempRate / U0()); });

  // --- population ---
  const natural = births - deaths;
  const domestic = (OC.flowQ || 0) + s.pop * 0.0105 / 4 + (SHORT0 - H.shortage) * 0.1 + (s.support - 50) * 15 - (100 - s.ec.top) * 35 - Math.max(0, unempRate - 0.116) * s.pop * 0.03 / 4 - (E.blackout ? 1200 : 0) - F.shortage * s.pop * 0.01 + (CC.coverage - 0.7) * 700;
  s.popGrowth = natural + domestic;
  // migrants by age: families with children leave most
  G.k04 += domestic * 0.12; G.k517 += domestic * 0.25; G.a1864 += domestic * 0.5; G.s65 += domestic * 0.13;
  s.pop = G.k04 + G.k517 + G.a1864 + G.s65;
  const pr = s.pop / s.bor.reduce((a, b) => a + b.pop, 0); s.bor.forEach(b => b.pop *= pr);

  // --- budget (€B/yr) ---
  const B = s.b;
  const TC = taxCalc(s, s.tax); s.taxNow = TC;
  // federal grants for specific tasks (hospitals, schools, U-Bahn share, care fund): about €1.5B (model estimate)
  const fedA = Math.max(0, FED0.aid * (1 - (s.fedCut || 0)) * Math.pow(1.02, s.t / 4) - fedHeld(s));
  const ofF = ofStep(s, rep, ev, R, sandbox);
  B.revParts = Object.assign({}, TC.parts, { 'Federal grants for specific tasks': fedA });
  if (s.pol.shops === 'sh2') B.revParts['Other income (charges, rents, transfers)'] += 0.01;
  { const infl = Math.max(0, (s.d.informal - 7) / 100); B.revParts['Municipal payroll tax'] *= 1 - infl; B.revParts['Housing contribution'] *= 1 - infl; B.revParts['Shared federal taxes'] *= 1 - infl * 0.3; }
  if (flags.nationalize) { B.revParts['Municipal payroll tax'] *= 0.7; }
  if (F0.recession > 0) { B.revParts['Shared federal taxes'] *= 0.93; B.revParts['Municipal payroll tax'] *= 0.95; B.revParts['Overnight tax'] *= 0.85; }
  s.k.vacBack = TC.vacBack || 0;
  B.rev = Object.values(B.revParts).reduce((a, b) => a + b, 0);
  const wage = 0.75 * s.un.civ + 0.25 * s.un.uni + DP.wageAdd;
  B.baseExp = B.baseExp || 20.78; const base = B.baseExp;
  B.baseExp *= Math.pow(1 + A.expGrowth + 0.35 * (wage - 3) / 100 + (F0.inflation || 0), 0.25);
  const shelterCost = (H.shelter - SHELT0) * 25000 / 1e9;
  const careOps = CC.newSeats * A.seatOp / 1e9 * (staffed);
  const prog = fx.op + jgCost + trainCost * 4 + storeOps + careOps - wasteSave + dealCost(s) + budCost(s) - (s.hr ? s.hr.save || 0 : 0) + progCost(s) + (s.tp ? s.tp.cost : 0) + (s.snap ? s.snap.paid : 0);
  const capTotal = Object.keys(C).reduce((a, k) => a + (k === 'water' ? 0 : k === 'stores' ? 0 : k === 'acq' && !flags.acquire ? 0 : k === 'build' ? C[k] * buildUse : C[k]), 0) / 4 + (s.ld.investDue > 0 ? Math.min(s.ld.investDue, 0.25) : 0) + storeCost + (s.pol.method === 'p2' && s.methodQ === 1 ? 0.3 : 0);
  let bonds = capTotal * P.bond / 100; let payGo = capTotal - bonds;
  if (s.b.fcb && !sandbox && P.cap && Object.values(P.cap).some(v => v > 0)) rep.notes.push('Budget freeze: new capital spending is frozen until the operating budget balances.');
  if (bonds > B.headroom && !sandbox) { payGo += bonds - B.headroom; bonds = B.headroom; rep.notes.push('Borrowing limit reached: the federal financing agency will not lend more under the Stability Pact this year. Capital beyond the limit is paid from the operating budget.'); }
  B.headroom = Math.max(0, B.headroom - bonds + (B.headroom < 8 ? 0.5 : 0));
  B.newDebt += bonds;
  B.debt = (B.debt ?? 17.0) + bonds + baseLoan(s.year) / 4;   // existing investment programme is loan-financed
  F0.rate = A.bondRate + 0.0025 * F0.notch + F0.macro;
  B.debtService = (B.debtService || 0) + bonds * F0.rate;
  B.expParts = { 'Existing city services': base, 'New programmes (laws, care, training)': prog, 'Homeless services cost change': shelterCost, 'Interest and repayment on plan loans': B.debtService, 'Capital paid from the budget': payGo * 4, 'Flood and storm repairs': s.clim.floodLoss || 0, 'Enterprise losses covered': s.d.subsidy, 'Statistics and audits': P.audit || 0, 'Prevention and social work (change)': s.js ? s.js.cost : 0, 'Stalled projects (carrying cost)': s.d.stalledB * 0.04, 'Schools: support staff': s.sc ? s.sc.cost : 0 };
  if (s.ld.investDue > 0) s.ld.investDue = Math.max(0, s.ld.investDue - 0.25);
  s.clim.floodLoss = (s.clim.floodLoss || 0) * 0.5;
  const expRaw = Object.values(B.expParts).reduce((a, b) => a + b, 0);
  B.savings = Math.max(0, Math.min(0.8, expRaw - B.rev));
  if (B.savings > 0) B.expParts['Department savings (service cuts)'] = -B.savings;
  // budget reserves (model estimate €0.8B): one-time money, drawn after routine savings run out
  if (B.reserves === undefined) B.reserves = 0.8;
  const gap0 = expRaw - B.savings - B.rev; B.draw = 0;
  if (gap0 > 0 && B.reserves > 0) { B.draw = Math.min(gap0, B.reserves * 4); B.reserves -= B.draw / 4; B.expParts['Drawn from reserves (one-time)'] = -B.draw; }
  else if (gap0 < 0 && B.reserves < 0.8) { const dep = Math.min(-gap0, (0.8 - B.reserves) * 4); B.reserves += dep / 4; B.expParts['Deposit to reserves'] = dep; B.draw = -dep; }
  B.exp = expRaw - B.savings - B.draw;
  B.deficit = B.rev - B.exp;
  B.capTotal = capTotal * 4; B.bonds = bonds * 4; B.netBorrow = B.bonds + baseLoan(s.year) + Math.max(0, -B.deficit);
  if (B.deficit < -0.1) B.streak++; else B.streak = 0;
  if (!sandbox && !B.fcb && B.streak >= 4) { B.fcb = true; rep.events.push({ k: 'bad', t: 'Emergency budget freeze', d: 'Four straight quarters of operating deficits on top of the borrowing for investment: under the Stability Pact the finance department freezes new programmes and capital starts until the operating budget balances.' }); s.support -= 4; }
  if (B.fcb && B.deficit >= 0 && B.draw <= 0 && B.savings < 0.4) { B.fcb = false; rep.events.push({ k: 'good', t: 'Budget freeze lifted', d: 'The operating budget is balanced again; new programmes can start.' }); }

  // --- credit rating (model: AA+ scale at the start; Vienna borrows mostly through the federal financing agency) ---
  const stress = (B.savings > 0.6 ? 1 : 0) + (B.draw > 0.2 ? 1 : 0) + (B.reserves < 0.2 ? 1 : 0) + (B.deficit < -0.1 ? 1 : 0) + (B.fcb ? 2 : 0) + ((B.debt || 17) / B.rev > 1.1 ? 1 : 0);
  if (stress >= 2) { F0.badQ++; F0.goodQ = 0; } else if (stress === 0) { F0.goodQ++; F0.badQ = 0; } else { F0.badQ = Math.max(0, F0.badQ - 1); }
  if (F0.badQ === 2 && F0.outlook >= 0) { F0.outlook = -1; rep.events.push({ k: 'warn', t: 'Outlook cut to negative', d: 'Rating agencies warn that recurring spending is outpacing recurring revenue.' }); }
  if (F0.badQ >= 4) { F0.notch++; F0.badQ = 0; rep.events.push({ k: 'bad', t: 'Credit rating downgraded', d: `Vienna's credit rating loses a notch (now ${ratingName(F0.notch)}). Every new loan costs about 0.25 points more interest.` }); }
  if (F0.goodQ >= 12 && F0.notch > -1) { F0.notch--; F0.goodQ = 0; F0.outlook = 0; rep.events.push({ k: 'good', t: 'Credit rating upgraded', d: `Agencies reward two years of balanced budgets (now ${ratingName(F0.notch)}).` }); }
  // --- macro cycle, pensions ---
  if (F0.recession > 0) { F0.recession--; if (F0.recession === 0) rep.events.push({ k: 'good', t: 'Recession ends', d: 'Hiring and tax receipts recover.' }); }
  F0.macro *= 0.9; F0.inflation = (F0.inflation || 0) * 0.8;
  if (s.q === 3) { // city civil servants' pensions are paid from the budget, not from a fund: no market shocks
    const ret = 0.07, adj = 0;
    F0.pensionAdj = 0;
    
  }
  // --- union contracts ---
  CONTRACTS.forEach(c => {
    if (s.un.done[c.id] || s.year !== c.at[0] || s.q !== c.at[1]) return;
    if (ev && !o.auto && !sandbox) { pushDecision(s, { id: c.id, t: `Contract talks: ${c.name}`, d: c.desc, opts: RAISE_OPTS }); }
    else applyDecision(s, c.id, 'r3');
  });
  // --- the budget year: draft in autumn, coalition talks, City Council vote in December; the year runs January to December ---
  if (s.q === 4 && !sandbox && !s.lost) {
    const gapNow = Math.max(0, (B.savings || 0) + Math.max(0, B.draw || 0)), bu = budOf(s); bu.ask = budAsk(s);
    if (gapNow > 0.1) rep.notes.push(`Budget draft for ${s.year + 1}: to balance the operating budget, departments are cutting €${gapNow.toFixed(2)}B a year${B.draw > 0 ? ' and reserves are being drawn' : ''}. The City Council votes in December.`);
    if (ev && !o.auto) pushDecision(s, { kind: 'budget', id: 'bud' + s.year, def: 'half', t: `Budget talks with NEOS (budget ${s.year + 1})`, d: `NEOS will only vote for your ${s.year + 1} budget in December if it includes some of their priorities and the districts' wishes: about €${bu.ask.toFixed(2)}B for smaller kindergarten groups, school support staff and district projects. The cost runs January to December ${s.year + 1}.`, chip: 'Budget talks', why: 'Your coalition partner is waiting for your answer before the December vote.', btn: 'Answer NEOS', dflt: 'If you do not decide, negotiators settle halfway.', opts: BUD_OPTS });
    else budDecide(s, 'half');
  }
  if (s.q === 1 && s.t > 0 && !sandbox) {
    const held = s.bud && s.bud.deal === 'none';
    if ((B.deficit < -0.1 && s.support < 45) || (held && B.deficit < 0 && s.support < 52)) { Object.keys(P.cap).forEach(k => P.cap[k] *= 0.8); rep.events.push({ k: 'warn', t: 'Coalition trims your budget', d: `NEOS voted for the ${s.year} budget only after plan capital was cut by 20% (support ${Math.round(s.support)}%, operating deficit €${(-B.deficit).toFixed(2)}B).` }); }
    else if (ev) rep.events.push({ k: 'good', t: 'Budget in force', d: `The City Council's December vote holds: the ${s.year} budget is in force${s.bud && s.bud.cost > 0 ? `, with €${s.bud.cost.toFixed(2)}B of NEOS and district priorities` : ''}.` });
  }
  if (s.q === 1) rgbVote(s, rep, ev, R, sandbox);
  if (s.q === 2 && !sandbox && B.savings + Math.max(0, B.draw) > 0.1) rep.notes.push(`Mid-year: the city is still closing a gap of €${(B.savings + Math.max(0, B.draw)).toFixed(2)}B a year with cuts${B.draw > 0 ? ' and reserves' : ''}.`);
  fedStep(s, rep, ev, R, sandbox);
  snapStep(s, rep, ev, R, sandbox);
  sbStep(s, L.unemployed / L.lf);
  // --- climate: heat and floods ---
  const CL = s.clim;
  CL.protect = Math.min(1, CL.protect + C.coast / 4 * effK / 1.5);
  CL.cool = Math.min(1, CL.cool + C.cool / 4 * effK / 0.5 + (C.nychahp || 0) / 4 * effK / 2);
  CL.heat = 150 * Math.pow(1.01, s.t / 4) * (1 - CL.cool * 0.4) * (E.blackout ? 1.3 : 1) * (1 - (s.hl.life - 81) * 0.02);
  // --- region: firms and jobs moving to Lower Austria ---
  const finJobs = L.sectors.fin + L.sectors.info + L.sectors.prof;
  s.reg.moved = Math.max(0, (55000 + 70000 + 190000) - finJobs) * 0.6;
  s.reg.commuters = OC0.comm * (finJobs / 315000) * (1 - (s.tax.commuter - 3) * 0.05);

  // --- support ---
  deepPost(s, { storeOps, transitB: C.transit || 0 }, rep, ev && !sandbox, R);
  const sat = 50 - s.d.supPen - (s.js ? s.js.supPen : 0) + fx.support * 1.2 - (H.rentG - 3) * 1.5 - (H.shortage - SHORT0) / 10000 - (F.insec - INSEC0) * 80 - (unempRate - U0()) * 120 - F.shortage * 150 - F.black * 0.3 - (E.blackout ? 6 : 0) - (B.fcb ? 8 : 0) - B.savings * 2 + (s.tr.rides / RIDES0 - 1) * 20 + (s.hl.life - 81) * 4 + (L.jg > 0 ? 1 : 0) - (s.ec.top < 70 ? 3 : 0) + (CC.coverage - 0.7) * 10 - (W.breaks - 600) / 100 - (W.bill / 450 - 1) * 5 - Math.max(0, 0.95 - EL.ratio) * 20;
  ocPost(s, { TC, H, ev: ev, rep, R, sandbox });
  const TB = taxCalc(s, TAX0); const tb = TC.pay.reduce((a, p, i) => a + (i < 10 ? (p - TB.pay[i]) * GROUPS[i].units : 0), 0) / (AGI0 * 0.9 * Math.pow(1.025, s.t / 4));
  const satT = sat - tb * 400 + (s.un.civ - 3) * 1.5 - (F0.recession > 0 ? 3 : 0) - (CL.heat - 150) / 30;
  s.support += (Math.max(5, Math.min(90, satT)) - s.support) * 0.25;
  newsStep(s, rep, ev, R, sandbox, { capF });
  opStep(s);
  s.bor.forEach(b => { b.support = borSupport(s, b.id); });

  // --- City Council election (April 2030, inside Q2 2030): you stay mayor if the SPÖ stays strong enough to lead a coalition ---
  if (s.year === 2030 && s.q === 2 && !s.el2029) {
    const share = voteShare(s) + (ev && !sandbox ? (R() * 2 - 1) * 3 : 0);
    s.el2029 = { share, won: share >= VWIN || sandbox };
    if (s.el2029.won) rep.events.push({ k: 'good', t: 'Re-elected in April 2030', d: `The SPÖ wins ${share.toFixed(1)}% (2025: ${V0}%) and you form the next city government. The plan continues.` });
    else {
      s.lost = true;
      LAWS.forEach(l => s.pol[l.id] = l.opts[0].id); s.pending = {};
      Object.keys(P.cap).forEach(k => P.cap[k] *= 0.3); Object.keys(P.train).forEach(k => P.train[k] *= 0.5);
      rep.events.push({ k: 'bad', t: 'Voted out in April 2030', d: `The SPÖ falls to ${share.toFixed(1)}% and a coalition without it takes over the Rathaus. The new mayor repeals your laws and cuts plan investment by 70%. You can watch the consequences, or undo and try again.` });
    }
  }

  cnStep(s, rep, R, ev, sandbox);

  // --- random events ---
  let hurri = false;
  if (ev && !sandbox) {
    const r = R(); const sv = A.storm;
    if (r < 0.07) { s.ec.top *= 1 - 0.04 * sv; L.sectors.fin *= 1 - 0.015 * sv; rep.events.push({ k: 'bad', t: 'Financial-market slump', d: 'Bank and insurance profits fall across Europe. Shared federal taxes come in lower; finance trims jobs.' }); }
    else if (r < 0.12 && s.q >= 3) { H.costIdx *= 1 + 0.01 * sv; s.f.priv *= 1 - 0.02 * sv * (1 - Math.min(0.7, (s.huntsDone || 0) / 0.15)); W.cond -= 2 * sv; rep.events.push({ k: 'bad', t: 'Storm and heavy rain', d: 'A storm system brings days of heavy rain. Sewers overflow, the Wien river rises and deliveries to the wholesale market in Inzersdorf are disrupted.' }); }
    else if (r < 0.18) { s.fedCut = Math.min(0.3, (s.fedCut || 0) + 0.08 * sv); s.snapCut = Math.min(0.02, (s.snapCut || 0) + 0.005 * sv); rep.events.push({ k: 'bad', t: 'Federal savings package', d: 'The federal government cuts grants to the states to meet the EU deficit rules. Federal money for specific tasks in Vienna drops about 8%.' }); }
    else if (r < 0.23) { s.migrants = 1200 * sv; rep.events.push({ k: 'warn', t: 'New arrivals', d: 'More refugees arrive in Vienna than expected, many with subsidiary protection. They are entitled to Vienna\'s minimum income and some need emergency housing.' }); }
    else if (r < 0.27) { H.costIdx *= 1 + 0.015 * sv; rep.events.push({ k: 'warn', t: 'Material prices rise', d: 'Steel, cement and timber prices rise; construction costs up about 1.5%.' }); }
    else if (r < 0.31 && (fx.climate < -2 || L.morale < 0.95)) { L.morale -= 0.01; rep.events.push({ k: 'bad', t: 'Strike wave', d: 'Unions strike over conditions and pay; output dips this quarter.' }); }
    else if (r < 0.34 && s.q === 1) { W.cond -= 3 * sv; rep.events.push({ k: 'warn', t: 'Deep freeze', d: 'A cold snap cracks old water mains and pushes district heating to its limit.' }); }
    else if (r < 0.355 && s.q >= 2) { hurri = true; const exp = (1 - s.clim.protect) * seaExp; s.clim.floodLoss = 0.4 * exp * sv; H.units -= 800 * exp; H.shortage += 800 * exp; s.f.priv *= 1 - 0.03 * exp; rep.events.push({ k: 'bad', t: 'Danube and Wien river flood', d: `After days of rain across the Alps the Danube runs near its design flow and the Wien river floods its valley. With ${Math.round(s.clim.protect * 100)}% of the extra protection built, damage is about €${(0.4 * exp).toFixed(2)}B and ${Math.round(800 * exp).toLocaleString('en-US')} homes are unusable for months.` }); }
    else if (r < 0.40 && !F0.recession) { F0.recession = 5; s.ec.top *= 0.95; L.unemployed += L.lf * 0.02; rep.events.push({ k: 'bad', t: 'Recession in Europe', d: 'The euro-area economy contracts. Shared federal taxes and the payroll tax drop for about five quarters; unemployment rises.' }); }
    else if (r < 0.42) { F0.macro += 0.0075; F0.inflation = 0.01; rep.events.push({ k: 'warn', t: 'Interest rates and prices jump', d: 'Inflation picks up and the European Central Bank raises rates. New city loans cost more and contract prices rise.' }); }
  }
  try { cityStep(s, { C, E, H, fx, R, ev, rep, sandbox, capF, heatWave: heat > 1, hurricane: hurri }); } catch (e) { if (typeof console !== 'undefined') console.error('cityStep', e); }
  if ((s.snapCut || 0) > 0) s.snapCut *= 0.97;
  if ((s.fedCut || 0) > 0) s.fedCut *= 0.97;

  // --- advisor notes ---
  if (E.margin < 0) rep.notes.push(`Power: firm supply is ${Math.round(-E.margin)} MW below the summer peak. Storage or renovation are the fastest fixes.`);
  if (H.shortage > SHORT0 * 0.95) rep.notes.push(`Housing: the shortage is still about ${Math.round(H.shortage / 1000)},000 homes. Starts take 8 quarters to finish, so build now for 2029.`);
  if (B.streak >= 1 && B.streak < 4 && !B.fcb && !sandbox) rep.notes.push(`Warning: ${B.streak} operating-deficit quarter${B.streak > 1 ? 's' : ''} in a row. At 4, the budget is frozen. Raise city levies (the City Council can) or cut programmes.`);
  if (B.deficit < -0.4) rep.notes.push(`Budget: operating deficit of €${(-B.deficit).toFixed(2)}B/yr on top of borrowing for investment. Four deficit quarters in a row freeze the budget.`);
  if (F.shortage > 0.02) rep.notes.push(fx.privFood < 0 ? 'Food: supermarkets are stocking less under price controls; queues are forming. Public stores or relaxed controls would help.' : `Food: supply is running ${(F.shortage * 100).toFixed(1)}% short of need after a disruption; it recovers over the next quarters.`);
  if (s.ec.top < 85) rep.notes.push('Tax base: high earners and firms are leaving for Lower Austria. Vienna\'s share of federal taxes and its payroll tax fall with them.');
  if (s.info < 0.5) rep.notes.push('Planning: information quality is low, so results vary widely from targets. Train planners or change the method.');
  if (EL.ratio < 0.93) rep.notes.push(`Care: ${Math.round(EL.need - EL.aides).toLocaleString('en-US')} carers short as the 65+ population grows. Short courses take one quarter.`);
  if (((s.year === 2029 && s.q >= 2)) && !cnOf(s).primDone && cnOf(s).prim === 'none' && s.mode === 'real') rep.notes.push('The SPÖ draws up its list for the 2030 election in December 2029. On the Politics tab you can put allies on safe places.');
  if (((s.year === 2029 && s.q >= 3) || (s.year === 2030 && s.q === 1)) && !s.el2029) rep.notes.push(`City Council election in April 2030: projected SPÖ vote ${voteShare(s).toFixed(1)}%. Below ${VWIN}% a coalition without the SPÖ becomes possible and you lose office.`);

  s.t++; s.q++; if (s.q > 4) { s.q = 1; s.year++; }
  s.lastReport = rep; if (s.log) { s.log.unshift(rep); if (s.log.length > 40) s.log.pop(); }
  record(s);
  return rep;
}

function pickBorough(s, R) {
  let best = null, bs = -1;
  s.bor.forEach(b => { const sc = (b.pov * b.pop / 1e5) * b.w / (1 + b.stores) * (0.8 + R() * 0.4); if (sc > bs) { bs = sc; best = b.id; } });
  return best;
}
function cityPov(s) { const p = s.bor.reduce((a, b) => a + b.pop, 0); return s.bor.reduce((a, b) => a + b.pov * b.pop, 0) / p; }
function optName(lawId, optId) { return LAWS.find(l => l.id === lawId).opts.find(o => o.id === optId).name; }
function qLabel(s) { return `Q${s.q} ${s.year}`; }

function snapshotKPIs(s) {
  return {
    t: s.t, label: qLabel(s), pop: s.pop, offVac: s.of ? (s.of.listNow ?? OF0.list) : OF0.list, fear: s.ice ? s.ice.fear * 100 : 60, fare: s.mta ? s.mta.fare : 467, vote: voteShare(s), supMN: s.op ? borSupport(s, 'MN') : 38.6, supBK: s.op ? borSupport(s, 'BK') : 37.4, supQN: s.op ? borSupport(s, 'QN') : 41.4, supBX: s.op ? borSupport(s, 'BX') : 42.1, supSI: s.op ? borSupport(s, 'SI') : 38.1, offVal: 100, shopVac: s.sb ? s.sb.city : 6.5, fedHeld: s.fed ? s.fed.held : 0, cityVac: s.hr ? (s.hr.vac ?? 0.038) * 100 : 3.8, filled: s.hr ? s.hr.filled : 63500, shortage: s.h.shortage, vacancy: s.h.vacancy, rent: s.h.rentIdx, shelter: s.h.shelter, street: s.h.street,
    done: s.h.done * 4, pubDone: s.h.pubDone * 4, nycha: s.h.nychaCond, social: s.h.social,
    supp: s.pg ? s.pg.suppDone : 0, beds: s.pg ? s.pg.beds : 0, ferry: s.pg ? s.pg.ferry : 1.0, snapPaid: s.snap ? s.snap.paid : 0,
    insec: s.f.insec * 100, stores: s.f.stores, foodShort: s.f.shortage * 100, black: s.f.black,
    margin: s.e.margin ?? (s.e.firm - s.e.peak), peak: s.e.peak, firm: s.e.firm, ghg: s.e.ghg, clean: (s.e.cleanShare || 0) * 100, price: s.e.price,
    unemp: s.lab.unemployed / s.lab.lf * 100, jg: s.lab.jg, gcp: s.ec.gcp, top: s.ec.top, climate: s.ec.climate, exports: s.ec.exportsB, imports: s.ec.importsB,
    rev: s.b.rev, exp: s.b.exp, deficit: s.b.deficit, debt: s.b.newDebt, debtTot: s.b.debt ?? 17.0, life: s.hl.life, support: s.support, info: s.info * 100, legal: s.legal, rides: s.tr.rides,
    pov: cityPov(s), teacherGap: s.ed.teacherGap, constr: s.lab.sectors.constr, health: s.lab.sectors.health,
    care: (s.cc.coverage ?? Math.min(1, s.cc.seats / (s.age.k04 * s.A.careTake))) * 100, seats: s.cc.seats, k04: s.age.k04, k517: s.age.k517, a1864: s.age.a1864, s65: s.age.s65,
    enroll: s.ed.enroll, aides: (s.el.ratio ?? s.el.aides / (s.age.s65 * s.A.aideRatio)) * 100, breaks: s.wt.breaks, bill: s.wt.bill, divert: s.ws.divert, shoot: s.sf.shoot, dispYr: s.cx ? s.cx.dispYr || 0 : 0, biz: s.cx ? s.cx.biz.n : BIZ0, bizOpen: s.cx ? s.cx.biz.open : 2300, bizClose: s.cx ? s.cx.biz.close : 2400, bizMoved: s.cx ? s.cx.biz.moved : 200, peakW: s.cx && s.cx.gr ? s.cx.gr.peakW : WIN0, marginW: s.cx && s.cx.gr ? s.cx.gr.marginW : 250, subMax: s.cx ? Math.max(...s.cx.net.map(n => n.load)) : 108, projLate3: s.cx ? s.cx.pr.late3 * 100 : 48.4, ovr: s.cx ? (s.cx.pr.ovr - 1) * 100 : 18, heatYr: s.cx ? s.cx.hz.heatYr : 0, felony: s.js.felony, murder: s.js.murder, jail: s.js.jail, od: s.js.od, evict: s.js.evict, trust: s.js.trust, officers: s.js.officers, lowlevel: s.js.low * 100, prevB: s.js.prev, vote: voteShare(s), fcb: s.b.fcb ? 1 : 0, lost: s.lost ? 1 : 0, heat: s.clim.heat, protect: s.clim.protect * 100, notch: s.fin.notch, bondRate: (s.fin.rate ?? s.A.bondRate) * 100, capUse: s.capUse ?? 0, moved: s.reg.moved, commuters: s.reg.commuters ?? 1000000, taxRev: s.taxNow ? s.taxNow.total : 89.9, wage: 0.75 * s.un.civ + 0.25 * s.un.uni, reserves: s.b.reserves ?? 7.2, ghgB: s.cb ? s.cb.bElec + s.cb.bFuel : 33.3, ghgT: s.cb ? s.cb.trans : 13.7, ghgW: s.cb ? s.cb.waste : 1.96, ghgEmb: s.cb ? s.cb.emb : 0, budgetLeft: s.cb ? s.cb.left : 38, elecShare: s.cb ? s.cb.elec * 100 : 10, evShare: s.cb ? s.cb.ev * 100 : 3, path15: CLIMATE.path15(s.t), ll97: CLIMATE.ll97(s.t), migYr: s.oc ? s.oc.migYr : 0, rushTot: s.ex ? s.ex.rushTot : 0, antWh: s.oc ? s.oc.antWh || 0 : 0, landOk: s.ld ? sitesCap(s).ok : 0, noLand: s.ld ? (1 - s.ld.useShare) * 100 : 0, veh: s.rd ? s.rd.veh : 590000, toll: s.rd ? s.rd.toll : 9, mtaRev: s.rd ? s.rd.rev : 0.55, classComp: s.sc ? s.sc.comp : 64, classReq: s.sc ? s.sc.req : 80, beds1000: s.hp && s.hp.total ? s.hp.total / s.pop * 1000 : 2.9, bedRatio: s.hp ? (s.hp.worstRatio || 1) * 100 : 100, bedShort: s.hp ? s.hp.short || 0 : 0, seaCm: s.fl ? s.fl.cm : 8, floodPrem: s.fl ? s.fl.prem : 1500, floodPol: s.fl ? s.fl.pol : 53000,  leftUnits: s.oc ? s.oc.leftUnits : 0, commAll: (s.reg.commuters ?? 1000000) + (s.oc ? s.oc.commAdd : 0), revWait: s.oc ? s.oc.revWait : 0, revDays: s.oc ? s.oc.revDays : 25.4, mat: s.oc ? (s.oc.mat - 1) * 100 : 0, instWait: s.oc ? s.oc.instWait : 0, whExtra: s.oc ? s.oc.whExtra : 0, distress: s.oc ? s.oc.distress * 100 : 10, abandoned: s.oc ? s.oc.abandoned : 0, avoidB: s.oc ? s.oc.lostB : 0, hire: s.oc ? s.oc.hire : 1, waitlist: s.d.waitlist, waitYears: s.d.waitYears, lottery: s.d.lottery, queueMin: s.d.queueMin, informal: s.d.informal, leak: s.d.leak, late: s.d.late, stalled: s.d.stalled, stalledB: s.d.stalledB, crowd: s.d.crowd * 100, commute: s.d.commuteAvg, protest: s.d.protest, dataGap: s.d.dataGap, quality: s.d.quality, subsidy: s.d.subsidy, phantom: s.d.phantom, peWeight: s.d.peWeight * 100, rateTop: s.taxNow ? s.taxNow.rate[10] * 100 : 12.6, rateLow: s.taxNow ? (s.taxNow.rate[0] + s.taxNow.rate[1] + s.taxNow.rate[2]) / 3 * 100 : 12.1,
  };
}
function record(s) { s.hist.push(snapshotKPIs(s)); }

function clone(o) { return JSON.parse(JSON.stringify(o)); }
function lite(s) { const { hist, log, scen, cx, ...rest } = s; const c = clone(rest); if (cx) { const { hh, ...cr } = cx; c.cx = clone(cr); c.cx.hh = null; } c.hist = [hist[hist.length - 1]]; c.log = null; c.scen = []; return c; }
function project(s, n = 8, opt = {}) { const c = lite(s); if (opt.A) Object.assign(c.A, opt.A); if (opt.seed) c.seed = opt.seed; for (let i = 0; i < n; i++) step(c, { events: !!opt.events }); return c.hist; }

// ===== PLANNING TOOLS =====
const GOALDEF = {
  shortage: { better: -1, scale: 20000 }, shelter: { better: -1, scale: 3500 }, insec: { better: -1, scale: 3 }, margin: { better: 1, scale: 150 },
  ghg: { better: -1, scale: 0.8, goal: g => 4.0 * (1 - g / 100) }, unemp: { better: -1, scale: 1.5 }, life: { better: 1, scale: 0.6 }, support: { better: 1, scale: 10 }, care: { better: 1, scale: 20 },
};
function goalVal(s, k) { const d = GOALDEF[k]; return d.goal ? d.goal(s.goals[k]) : s.goals[k]; }
function gap(s, k, v) { const d = GOALDEF[k], g = goalVal(s, k); return Math.max(0, (d.better < 0 ? v - g : g - v) / d.scale); }

// Solver: pattern search over every plan lever, minimising unmet goals + cost, with the budget rules as hard penalties.
function solverVars(s) {
  const { fx, flags } = fxAll(s);
  const v = [];
  CAPITAL.forEach(c => { if ((c.id === 'acq' && !flags.acquire) || (c.id === 'stores' && fx.storesCap !== 9999)) return; v.push({ g: 'cap', id: c.id, max: c.max }); });
  TRAIN.forEach(t => v.push({ g: 'train', id: t.id, max: t.max }));
  v.push({ g: 'rule', id: 'homeless', max: 60 }); v.push({ g: 'rule', id: 'bond', max: 100 });
  return v;
}
function getV(p, x) { return x.g === 'cap' ? p.cap[x.id] : x.g === 'train' ? p.train[x.id] : p[x.id]; }
function setV(p, x, val) { val = Math.max(0, Math.min(x.max, val)); if (x.g === 'cap') p.cap[x.id] = val; else if (x.g === 'train') p.train[x.id] = val; else p[x.id] = val; }
function planCost(p) { return CAPITAL.reduce((a, c) => a + p.cap[c.id], 0) + TRAIN.reduce((a, t) => a + p.train[t.id] * t.cost / 1e9, 0); }
function evalPlan(s, plan, goals, tax) {
  const c = lite(s); c.plan = clone(plan); const n = Math.max(4, 20 - s.t);
  if (tax) { c.tax.prop[3] = TAX0.prop[3] * (1 + tax.c4 / 100); if (tax.mill > c.tax.mill) { const tx = clone(c.tax); tx.mill = tax.mill; if (c.mode === 'real') c.taxPending = { tx, age: 0 }; else c.tax.mill = tax.mill; } }
  let fcbQ = 0, defSum = 0;
  for (let i = 0; i < n; i++) { step(c, { events: false }); if (c.b.fcb) fcbQ++; if (c.b.deficit < 0) defSum += -c.b.deficit; }
  const end = c.hist[c.hist.length - 1];
  let unmet = 0; goals.forEach(k => unmet += Math.min(3, gap(c, k, end[k])));
  const score = unmet * 10 + planCost(plan) * 0.08 + fcbQ * 6 + defSum * 0.4 + Math.max(0, -c.b.deficit) * 3 + c.b.streak * 2 + (c.lost ? 25 : 0);
  return { score, end, fcbQ, unmet };
}
function* solveGen(s, goals, opt = {}) {
  const vars = solverVars(s); let plan = clone(s.plan); plan.bond = 100;
  let tax = opt.tax ? { c4: Math.max(0, (s.tax.prop[3] / TAX0.prop[3] - 1) * 100), mill: s.tax.mill } : null;
  let best = evalPlan(s, plan, goals, tax); let evals = 1;
  const tv = [{ id: 'c4', max: 200 }, { id: 'mill', max: 2 }];
  const phases = [{ tax: false, fracs: [0.4, 0.2, 0.1, 0.05, 0.025] }];
  if (opt.tax) phases.push({ tax: true, fracs: [0.25, 0.1, 0.05, 0.025] });
  for (const ph of phases) for (const f of ph.fracs) {
    let improved = true, sweeps = 0;
    while (improved && sweeps < 3) {
      improved = false; sweeps++;
      if (ph.tax) for (const x of tv) for (const dir of [1, -1]) { const t2 = clone(tax); t2[x.id] = Math.max(0, Math.min(x.max, t2[x.id] + dir * f * x.max)); if (t2[x.id] === tax[x.id]) continue; const r = evalPlan(s, plan, goals, t2); evals++; if (r.score < best.score - 1e-6) { tax = t2; best = r; improved = true; } }
      for (const x of vars) {
        for (const dir of [1, -1]) {
          const p2 = clone(plan); setV(p2, x, getV(plan, x) + dir * f * x.max);
          if (getV(p2, x) === getV(plan, x)) continue;
          const r = evalPlan(s, p2, goals, tax); evals++;
          if (r.score < best.score - 1e-6) { plan = p2; best = r; improved = true; }
        }
        yield { evals, best, plan, tax, frac: f };
      }
    }
  }
  return { evals, best, plan, tax, done: true };
}

// Monte Carlo: same plan, random events + assumptions drawn ±15%
const UNC = ['unitCost', 'hhForm', 'privPermits', 'flight', 'climateResp', 'albany', 'storeReach', 'windCost', 'peakGrowth', 'expGrowth', 'careTake', 'aideRatio', 'storm', 'migNet', 'matElast', 'convert', 'avoidLR', 'installCap'];
function monteCarlo(s, runs = 40, n) {
  n = n || Math.max(4, 20 - s.t);
  const out = [];
  for (let r = 0; r < runs; r++) {
    const R = rng(9001 + r * 131 + s.t * 7);
    const A = {}; UNC.forEach(k => A[k] = s.A[k] * (0.85 + R() * 0.3));
    out.push(project(s, n, { A, events: true, seed: 5000 + r * 977 }));
  }
  const keys = Object.keys(out[0][0]).filter(k => typeof out[0][0][k] === 'number');
  const band = {};
  keys.forEach(k => {
    band[k] = out[0].map((h, i) => { const vals = out.map(o => o[i][k]).sort((a, b) => a - b); const q = p => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))]; return { t: h.t, p10: q(0.1), p50: q(0.5), p90: q(0.9) }; });
  });
  const goalsMet = Object.keys(GOALDEF).map(k => ({ k, p: out.filter(o => gap(s, k, o[o.length - 1][k]) === 0).length / runs }));
  return { ends: out.map(o => o[o.length - 1]), band, goalsMet, runs, fcbP: out.filter(o => o.some(h => h.fcb)).length / runs, loseP: out.filter(o => o[o.length - 1].lost).length / runs };
}
// Sensitivity: each assumption −25% / +25%, effect on one indicator at the end of the plan
function sensitivity(s, metric) {
  const n = Math.max(4, 20 - s.t); const base = project(s, n); const b = base[base.length - 1][metric];
  return Object.keys(ASSUME).map(k => {
    const v0 = s.A[k] ?? ASSUME[k].v, lo = project(s, n, { A: { [k]: v0 * 0.75 } }), hi = project(s, n, { A: { [k]: v0 * 1.25 } });
    return { k, name: ASSUME[k].name, lo: lo[lo.length - 1][metric] - b, hi: hi[hi.length - 1][metric] - b };
  }).sort((x, y) => (Math.abs(y.hi - y.lo)) - (Math.abs(x.hi - x.lo)));
}

// Material balances (annual)
function balances(s) {
  const { fx, flags } = fxAll(s); const P = s.plan; const H = s.h; const L = s.lab; const E = s.e;
  const pipePub = H.pipePub.filter(x => x.q <= s.t + 4).reduce((a, x) => a + x.n, 0);
  const pipePriv = H.pipePriv.filter(x => x.q <= s.t + 4).reduce((a, x) => a + x.n, 0);
  const hhNeed = H.shortage / Math.max(1, 20 - s.t) * 4 + Math.max(0, s.popGrowth) * 4 / 2.45 + s.A.hhForm;
  const inPipe = H.pipePriv.reduce((a, x) => a + x.n, 0) + H.pipePub.reduce((a, x) => a + x.n, 0);
  const resWorkers = 0.45 * L.sectors.constr + L.jg * 0.15;
  const foodNeed = 1100 * s.pop / 2040000;
  const covered = Math.min(0.9, s.f.stores * s.A.storeReach / s.pop);
  const capWant = Object.keys(P.cap).reduce((a, k) => a + (k === 'water' ? 0 : k === 'acq' && !flags.acquire ? 0 : k === 'stores' && fx.storesCap !== 9999 ? 0 : P.cap[k]), 0);
  const healthNeed = 125000 * 1.01 + fx.healthNeed;
  const cNeed = careNeed(s, flags);
  const cSoon = s.cc.seats + s.cc.pipe.filter(x => x.q <= s.t + 4).reduce((a, x) => a + x.n, 0);
  const askedSeats = TRAIN.filter(t => !t.short).reduce((a, t) => a + P.train[t.id], 0);
  const aideNeed = s.age.s65 * s.A.aideRatio;
  return [
    { id: 'homes', name: 'Homes', unit: 'units/yr', need: hhNeed, have: pipePub + pipePriv, how: `To close the ${fmt(H.shortage)}-home shortage by Q4 2031 you need ${fmt(H.shortage / Math.max(1, 20 - s.t) * 4)} net new homes a year, plus ${fmt(s.A.hhForm)} for latent household formation and ${fmt(Math.max(0, s.popGrowth) * 4 / 2.45)} for population growth. Supply = homes due in the next 4 quarters (private ${fmt(pipePriv)}, public ${fmt(pipePub)}).`, src: 'shortfall' },
    { id: 'crew', name: 'Construction crews', unit: 'workers', need: inPipe * s.A.workersPerUnit, have: resWorkers, how: `Each home under construction ties up ≈${s.A.workersPerUnit} workers for 2 years. In pipeline: ${fmt(inPipe)} homes. Supply = 45% of ${fmt(L.sectors.constr)} construction jobs plus job-guarantee helpers.`, src: 'jobs' },
    { id: 'food', name: 'Food supply', unit: 'kt/yr', need: foodNeed, have: foodNeed * (1 - s.f.shortage), dec: 0, how: `About 1.1 million tonnes of food a year feed Vienna (≈550 kg per person, estimate). City grocery halls cover ${(covered * 100).toFixed(1)}% of residents. Private supply index ${(s.f.priv * 100).toFixed(0)}%.`, src: 'foodFlow' },
    { id: 'access', name: 'Food access', unit: 'people', need: s.f.insec * s.pop, have: s.f.stores * s.A.storeReach, how: `${fmt(s.f.insec * s.pop)} residents cannot afford a proper meal every other day. Each city grocery hall is assumed to serve ≈${fmt(s.A.storeReach)} regular shoppers with staples 30% below retail.`, src: 'grocery30' },
    { id: 'peak', name: 'Winter peak power', unit: 'MW', need: E.peak, have: E.firm, how: `Vienna's winter evening peak ≈ ${fmt(E.peak)} MW (+${s.A.peakGrowth} MW/yr from heat pumps and electric cars; model estimate). Firm supply counts Wien Energie's gas plants, storage at 90%, wind at 25%, solar near 0% on winter evenings, renovation 1:1.`, src: 'star' },
    { id: 'energy', name: 'New clean electricity', unit: 'GWh/yr', need: E.gwh, have: E.solar * 1.0 + E.wind * 2.2, how: `Vienna uses ≈8,000 GWh/yr (model estimate). New city solar yields ≈1.0 GWh per MW, wind in Lower Austria and Burgenland ≈2.2 GWh per MW.`, src: 'energy' },
    { id: 'water', name: 'Drinking water', unit: 'k m³/day', need: s.wt.mgd, have: 600, how: `Vienna used about ${Math.round(LV('city.water', 380))} thousand m³ a day. The two mountain-spring pipelines can bring up to ≈600 (working capacity, assumption); the binding problem is pipes: ${fmt(s.wt.breaks)} main breaks a year.`, src: 'water' },
    { id: 'care', name: 'Kindergarten places', unit: 'children', need: cNeed, have: cSoon, how: `${fmt(s.age.k04)} children under 6; ${flags.universal ? 'with a guaranteed place from age 1, more' : Math.round(s.A.careTake * 100) + '%'} of families want a place. Places: about ${fmt(s.cc.seats)} in city and private kindergartens, plus your new groups. Educators needed: about 1 per 7 children.`, src: 'prek' },
    { id: 'aides', name: 'Home-care workers', unit: 'workers', need: aideNeed, have: s.el.aides, how: `${fmt(s.age.s65)} residents are 65+. At ≈${s.A.aideRatio} carers per older resident the city needs ${fmt(aideNeed)} (assumption).`, src: 'aides' },
    { id: 'nurses', name: 'Health workers', unit: 'workers', need: healthNeed, have: L.sectors.health, how: `About 125,000 health and social-care jobs in Vienna (model estimate) plus ${fmt(fx.healthNeed)} needed by your health laws.`, src: 'jobs' },
    { id: 'teachers', name: 'School support staff', unit: 'people', need: 6900, have: 6900 - s.ed.teacherGap, how: `Schools lack about ${fmt(Math.max(0, s.ed.teacherGap))} social workers, psychologists and language-support staff (model estimate). Pupil numbers are rising (now ${fmt(s.ed.enroll)}).`, src: 'classSize' },
    { id: 'seats', name: 'Training places', unit: 'places/yr', need: askedSeats, have: trainCap(s, fx), how: `Your training plan asks for ${fmt(askedSeats)} places a year (excluding short courses). The AMS, waff and colleges can run ${fmt(trainCap(s, fx))} plan places (assumption) plus what you build.`, src: 'cuny' },
    { id: 'agency', name: 'Department capacity', unit: '€B/yr of new work', need: Object.keys(P.cap).reduce((a, k) => a + P.cap[k], 0) + Math.max(0, fx.op) + LAWS.filter(l => s.pol[l.id] !== l.opts[0].id).length * 0.1, have: s.adminCap ?? s.A.adminCap, dec: 2, how: `City departments can absorb about €${(s.adminCap ?? s.A.adminCap).toFixed(2)}B a year of new programmes and projects (assumption, growing 15% a year plus trained planners). Each new law takes about €0.1B a year of department effort to carry out. Beyond that, projects slip and waste rises.`, src: 'budget' },
    { id: 'capital', name: 'Capital', unit: '€B/yr', need: capWant, have: Math.min(capWant * P.bond / 100, s.b.headroom * 4) + capWant * (1 - P.bond / 100), dec: 2, how: `Your plan invests €${capWant.toFixed(2)}B/yr (water is paid by fees). ${P.bond}% is financed by loans; remaining borrowing headroom ≈ €${s.b.headroom.toFixed(1)}B (assumption).`, src: 'budget' },
    { id: 'budget', name: 'Operating budget', unit: '€B/yr', need: s.b.exp, have: s.b.rev, dec: 2, how: `Revenue €${s.b.rev.toFixed(2)}B vs spending €${s.b.exp.toFixed(2)}B (model). Vienna's 2026 budget: about €20.8B.`, src: 'budget' },
    { id: 'trade', name: 'External earnings', unit: '€B/yr', need: s.ec.importsB, have: s.ec.exportsB, dec: 0, how: `Food, fuel and goods are bought from outside with euros earned by selling services, tourism, research and administration to the rest of Austria and the world.`, src: 'gdp' },
  ];
}

function fmt(n) { n = Math.round(n); return n.toLocaleString('en-US'); }

if (typeof module !== 'undefined') module.exports = { PROGRAMS, progOf, progAmt, progCost, progRamp, progStep, TPROJ, TP_BASE, tpOf, tpPropose, tpChance, tpStep, tpOpenYear, SNAP0, SNAP_OPTS, snapOf, snapStep, snapDecide, snapInsec, OP_BASE, OPGf, opOf, opStep, groupShare, borSupport, blocShift, voteShare0, AL_P, alOf, alParts, alChance, alDecide, alBlocked, mtaOf, iceOf, newsOf, voteShare, pushDecision, nextDecision, rgbOf, rgbChance, rgbVote, rgbLeases, BUD_OPTS, budOf, budCost, budAsk, budDecide, OF0, ofOf, ofStep, SB0, sbOf, sbStep, copaOn, FED0, FED_THREATS, FED_OPTS, fedOf, fedHeld, fedStep, fedDecide, HR0, hrOf, hrStep, dealPer, lawRadical, cnOf, seatsOf, grudgeOf, dealCost, dealQuote, makeDeal, primOpen, charterOptions, crcBallotYear, crcYes, startCRC, cnStep, PRIM, DEAL_VOTE, DEAL_MAX, OPEN_2029, CHARTER_OK, SEATS0, councilVote, auditChecks, ocInit, OC0, SITES, ldInit, proposeSite, sitesCap, siteChance, tollNow, scInit, hpInit, flInit, replayFare, replayPermits, REPLAY, ROAD0, SC0, HP0, cityInit, cityStep, hhSummary, backtest, BACKTEST, SUB_LINES, BIZ_SECT, GRID_SHAPE, cdLabel, JS0, jsInit, CLIMATE, cbInit, REGIMES, deepInit, LIVE, LV, U0, TAX0, TAXDEF, GROUPS, BLOCS, CONTRACTS, RAISE_OPTS, taxCalc, distribution, councilVote, propTaxVote, applyDecision, ratingName, lawRadical, SOURCES, BOROUGHS, SECTORS, LAWS, TRAIN, CAPITAL, HIST, CITIES, ASSUME, GOALDEF, newGame, step, project, balances, fxAll, snapshotKPIs, clone, cityPov, qLabel, fmt, optOf, solveGen, monteCarlo, sensitivity, evalPlan, voteShare, gap, goalVal, lite };
