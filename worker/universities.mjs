// Universities users can show as a text badge on the global leaderboards (9 Dec 2026).
// [id, short badge text, full name, country]. Text badges only: no crests or logos (trademarks).
// Ids are stored in D1, so never rename or reuse one; add new entries instead.
export const UNIVERSITIES=[
 // United Kingdom
 ["aberdeen","Aberdeen","University of Aberdeen","UK"],["abertay","Abertay","Abertay University","UK"],["aberystwyth","Aberystwyth","Aberystwyth University","UK"],
 ["anglia-ruskin","ARU","Anglia Ruskin University","UK"],["aston","Aston","Aston University","UK"],["bangor","Bangor","Bangor University","UK"],
 ["bath","Bath","University of Bath","UK"],["birkbeck","Birkbeck","Birkbeck, University of London","UK"],["birmingham","Birmingham","University of Birmingham","UK"],
 ["bournemouth","Bournemouth","Bournemouth University","UK"],["bradford","Bradford","University of Bradford","UK"],["brighton","Brighton","University of Brighton","UK"],
 ["bristol","Bristol","University of Bristol","UK"],["brunel","Brunel","Brunel University of London","UK"],["cambridge","Cambridge","University of Cambridge","UK"],
 ["cardiff","Cardiff","Cardiff University","UK"],["city","City","City St George's, University of London","UK"],["coventry","Coventry","Coventry University","UK"],
 ["cranfield","Cranfield","Cranfield University","UK"],["de-montfort","DMU","De Montfort University","UK"],["derby","Derby","University of Derby","UK"],
 ["dundee","Dundee","University of Dundee","UK"],["durham","Durham","Durham University","UK"],["east-anglia","UEA","University of East Anglia","UK"],
 ["edinburgh","Edinburgh","University of Edinburgh","UK"],["essex","Essex","University of Essex","UK"],["exeter","Exeter","University of Exeter","UK"],
 ["glasgow","Glasgow","University of Glasgow","UK"],["glasgow-caledonian","GCU","Glasgow Caledonian University","UK"],["goldsmiths","Goldsmiths","Goldsmiths, University of London","UK"],
 ["heriot-watt","Heriot-Watt","Heriot-Watt University","UK"],["hertfordshire","Herts","University of Hertfordshire","UK"],["huddersfield","Hudds","University of Huddersfield","UK"],
 ["hull","Hull","University of Hull","UK"],["imperial","Imperial","Imperial College London","UK"],["keele","Keele","Keele University","UK"],
 ["kent","Kent","University of Kent","UK"],["kcl","KCL","King's College London","UK"],["lancaster","Lancaster","Lancaster University","UK"],
 ["leeds","Leeds","University of Leeds","UK"],["leicester","Leicester","University of Leicester","UK"],["lincoln","Lincoln","University of Lincoln","UK"],
 ["liverpool","Liverpool","University of Liverpool","UK"],["lse","LSE","London School of Economics and Political Science","UK"],["lbs","LBS","London Business School","UK"],
 ["loughborough","Lboro","Loughborough University","UK"],["manchester","Manchester","University of Manchester","UK"],["mmu","Man Met","Manchester Metropolitan University","UK"],
 ["middlesex","Middlesex","Middlesex University","UK"],["newcastle","Newcastle","Newcastle University","UK"],["northumbria","Northumbria","Northumbria University","UK"],
 ["nottingham","Nottingham","University of Nottingham","UK"],["ntu","NTU","Nottingham Trent University","UK"],["open","Open Univ","The Open University","UK"],
 ["oxford","Oxford","University of Oxford","UK"],["oxford-brookes","Brookes","Oxford Brookes University","UK"],["plymouth","Plymouth","University of Plymouth","UK"],
 ["portsmouth","Portsmouth","University of Portsmouth","UK"],["qmul","QMUL","Queen Mary University of London","UK"],["queens-belfast","QUB","Queen's University Belfast","UK"],
 ["reading","Reading","University of Reading","UK"],["royal-holloway","RHUL","Royal Holloway, University of London","UK"],["salford","Salford","University of Salford","UK"],
 ["sheffield","Sheffield","University of Sheffield","UK"],["sheffield-hallam","Hallam","Sheffield Hallam University","UK"],["soas","SOAS","SOAS University of London","UK"],
 ["southampton","Southampton","University of Southampton","UK"],["st-andrews","St Andrews","University of St Andrews","UK"],["stirling","Stirling","University of Stirling","UK"],
 ["strathclyde","Strathclyde","University of Strathclyde","UK"],["surrey","Surrey","University of Surrey","UK"],["sussex","Sussex","University of Sussex","UK"],
 ["swansea","Swansea","Swansea University","UK"],["ucl","UCL","University College London","UK"],["ulster","Ulster","Ulster University","UK"],
 ["warwick","Warwick","University of Warwick","UK"],["westminster","Westminster","University of Westminster","UK"],["york","York","University of York","UK"],
 // Ireland
 ["tcd","TCD","Trinity College Dublin","Ireland"],["ucd","UCD","University College Dublin","Ireland"],["ucc","UCC","University College Cork","Ireland"],
 ["galway","Galway","University of Galway","Ireland"],["dcu","DCU","Dublin City University","Ireland"],["limerick","Limerick","University of Limerick","Ireland"],["maynooth","Maynooth","Maynooth University","Ireland"],
 // France
 ["polytechnique","l'X","École Polytechnique","France"],["ens-paris","ENS Paris","École Normale Supérieure – PSL","France"],["centralesupelec","Centrale","CentraleSupélec","France"],
 ["hec","HEC Paris","HEC Paris","France"],["essec","ESSEC","ESSEC Business School","France"],["escp","ESCP","ESCP Business School","France"],["edhec","EDHEC","EDHEC Business School","France"],
 ["sciences-po","Sciences Po","Sciences Po","France"],["sorbonne","Sorbonne","Sorbonne University","France"],["paris-saclay","Saclay","Université Paris-Saclay","France"],
 ["dauphine","Dauphine","Université Paris Dauphine – PSL","France"],["ensae","ENSAE","ENSAE Paris","France"],["ponts","Ponts","École des Ponts ParisTech","France"],
 ["mines-paris","Mines Paris","Mines Paris – PSL","France"],["insead","INSEAD","INSEAD","France"],["telecom-paris","Télécom","Télécom Paris","France"],["ensimag","Ensimag","Grenoble INP – Ensimag","France"],
 // Switzerland
 ["eth","ETH Zürich","ETH Zürich","Switzerland"],["epfl","EPFL","EPFL","Switzerland"],["uzh","UZH","University of Zurich","Switzerland"],
 ["st-gallen","St. Gallen","University of St. Gallen","Switzerland"],["geneva","Geneva","University of Geneva","Switzerland"],["lausanne","Lausanne","University of Lausanne","Switzerland"],["basel","Basel","University of Basel","Switzerland"],
 // Germany and Austria
 ["tum","TUM","Technical University of Munich","Germany"],["lmu","LMU","LMU Munich","Germany"],["heidelberg","Heidelberg","Heidelberg University","Germany"],
 ["hu-berlin","HU Berlin","Humboldt University of Berlin","Germany"],["fu-berlin","FU Berlin","Free University of Berlin","Germany"],["tu-berlin","TU Berlin","Technical University of Berlin","Germany"],
 ["bonn","Bonn","University of Bonn","Germany"],["mannheim","Mannheim","University of Mannheim","Germany"],["frankfurt","Goethe","Goethe University Frankfurt","Germany"],
 ["frankfurt-school","FS","Frankfurt School of Finance & Management","Germany"],["rwth","RWTH Aachen","RWTH Aachen University","Germany"],["kit","KIT","Karlsruhe Institute of Technology","Germany"],
 ["tu-darmstadt","TUDa","Technical University of Darmstadt","Germany"],["tu-dresden","TU Dresden","TU Dresden","Germany"],["stuttgart","Stuttgart","University of Stuttgart","Germany"],
 ["hamburg","Hamburg","University of Hamburg","Germany"],["cologne","Cologne","University of Cologne","Germany"],["gottingen","Göttingen","University of Göttingen","Germany"],
 ["freiburg","Freiburg","University of Freiburg","Germany"],["tubingen","Tübingen","University of Tübingen","Germany"],["whu","WHU","WHU – Otto Beisheim School of Management","Germany"],
 ["vienna","Uni Wien","University of Vienna","Austria"],["tu-wien","TU Wien","TU Wien","Austria"],["wu-vienna","WU Wien","WU Vienna University of Economics and Business","Austria"],
 // Netherlands and Belgium
 ["tu-delft","TU Delft","Delft University of Technology","Netherlands"],["uva","UvA","University of Amsterdam","Netherlands"],["vu-amsterdam","VU","Vrije Universiteit Amsterdam","Netherlands"],
 ["erasmus","Erasmus","Erasmus University Rotterdam","Netherlands"],["leiden","Leiden","Leiden University","Netherlands"],["utrecht","Utrecht","Utrecht University","Netherlands"],
 ["groningen","Groningen","University of Groningen","Netherlands"],["tilburg","Tilburg","Tilburg University","Netherlands"],["maastricht","Maastricht","Maastricht University","Netherlands"],
 ["tu-eindhoven","TU/e","Eindhoven University of Technology","Netherlands"],["twente","Twente","University of Twente","Netherlands"],
 ["ku-leuven","KU Leuven","KU Leuven","Belgium"],["ghent","Ghent","Ghent University","Belgium"],["ulb","ULB","Université libre de Bruxelles","Belgium"],["uclouvain","UCLouvain","UCLouvain","Belgium"],
 // Italy, Spain and Portugal
 ["bocconi","Bocconi","Bocconi University","Italy"],["polimi","PoliMi","Politecnico di Milano","Italy"],["polito","PoliTo","Politecnico di Torino","Italy"],
 ["sns-pisa","SNS Pisa","Scuola Normale Superiore","Italy"],["sapienza","Sapienza","Sapienza University of Rome","Italy"],["bologna","Bologna","University of Bologna","Italy"],
 ["padua","Padua","University of Padua","Italy"],["unimi","UniMi","University of Milan","Italy"],["luiss","LUISS","LUISS Guido Carli","Italy"],
 ["upf","UPF","Pompeu Fabra University","Spain"],["ie","IE","IE University","Spain"],["esade","ESADE","ESADE","Spain"],["iese","IESE","IESE Business School","Spain"],
 ["uc3m","UC3M","Charles III University of Madrid","Spain"],["ucm","Complutense","Complutense University of Madrid","Spain"],["upm","UPM","Technical University of Madrid","Spain"],
 ["ub","UB","University of Barcelona","Spain"],["upc","UPC","Polytechnic University of Catalonia","Spain"],
 ["nova-sbe","Nova SBE","Nova School of Business and Economics","Portugal"],["ist-lisbon","Técnico","Instituto Superior Técnico","Portugal"],["porto","Porto","University of Porto","Portugal"],["catolica-lisbon","Católica","Católica Lisbon","Portugal"],
 // Nordics
 ["kth","KTH","KTH Royal Institute of Technology","Sweden"],["sse","SSE","Stockholm School of Economics","Sweden"],["chalmers","Chalmers","Chalmers University of Technology","Sweden"],
 ["lund","Lund","Lund University","Sweden"],["uppsala","Uppsala","Uppsala University","Sweden"],["stockholm","Stockholm","Stockholm University","Sweden"],
 ["copenhagen","Copenhagen","University of Copenhagen","Denmark"],["dtu","DTU","Technical University of Denmark","Denmark"],["cbs","CBS","Copenhagen Business School","Denmark"],["aarhus","Aarhus","Aarhus University","Denmark"],
 ["oslo","Oslo","University of Oslo","Norway"],["ntnu","NTNU","Norwegian University of Science and Technology","Norway"],["nhh","NHH","Norwegian School of Economics","Norway"],["bi","BI","BI Norwegian Business School","Norway"],
 ["helsinki","Helsinki","University of Helsinki","Finland"],["aalto","Aalto","Aalto University","Finland"],["iceland","Iceland","University of Iceland","Iceland"],
 // Central and Eastern Europe, Greece and the Baltics
 ["warsaw","Warsaw","University of Warsaw","Poland"],["warsaw-tech","Warsaw Tech","Warsaw University of Technology","Poland"],["sgh","SGH","SGH Warsaw School of Economics","Poland"],["jagiellonian","UJ Kraków","Jagiellonian University","Poland"],
 ["charles","Charles","Charles University","Czechia"],["ctu-prague","CTU Prague","Czech Technical University in Prague","Czechia"],["vse","VŠE","Prague University of Economics and Business","Czechia"],
 ["elte","ELTE","Eötvös Loránd University","Hungary"],["bme","BME","Budapest University of Technology and Economics","Hungary"],["ceu","CEU","Central European University","Austria"],
 ["bucharest","Bucharest","University of Bucharest","Romania"],["ase-bucharest","ASE","Bucharest University of Economic Studies","Romania"],["sofia","Sofia","Sofia University","Bulgaria"],
 ["zagreb","Zagreb","University of Zagreb","Croatia"],["ljubljana","Ljubljana","University of Ljubljana","Slovenia"],["tartu","Tartu","University of Tartu","Estonia"],["taltech","TalTech","Tallinn University of Technology","Estonia"],
 ["vilnius","Vilnius","Vilnius University","Lithuania"],["riga-tech","RTU","Riga Technical University","Latvia"],["sse-riga","SSE Riga","Stockholm School of Economics in Riga","Latvia"],
 ["athens","Athens","National and Kapodistrian University of Athens","Greece"],["ntua","NTUA","National Technical University of Athens","Greece"],["aueb","AUEB","Athens University of Economics and Business","Greece"],
 ["cyprus","Cyprus","University of Cyprus","Cyprus"],["malta","Malta","University of Malta","Malta"],["luxembourg","Luxembourg","University of Luxembourg","Luxembourg"],
 // Not listed
 ["other","Other","Another university",""]
];
const BY_ID=new Map(UNIVERSITIES.map(([id,short,name,country])=>[id,{id,short,name,country}]));
export const university=id=>typeof id==="string"?BY_ID.get(id)||null:null;
