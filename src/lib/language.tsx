import { Children, cloneElement, isValidElement, type ReactNode, useEffect, useState } from "react";

export type Language = "en" | "fil";

export type CultureSectionContent = {
  introduction: string;
  topicsHeading: string;
  topics: { title: string; text: string }[];
  closingHeading: string;
  closing: string;
};

const cultureSectionContent: Record<Language, CultureSectionContent> = {
  en: {
    introduction: "Discover the cultural heritage and traditional way of life of Pontevedra, Negros Occidental, shaped by its colonial past, agricultural development, and close-knit communities. From its early settlement of Marayo to its growth as an agricultural municipality, Pontevedra's identity reflects a history of faith, hard work, education, and cooperation.\n\nIts extensive sugarcane plantations, historic haciendas, religious institutions, and upland communities have played an important role in shaping the lives of its people. Today, Pontevedra continues to carry the legacy of its history through its agricultural traditions, community values, and connection to the land.",
    topicsHeading: "Cultural Heritage and Traditions",
    topics: [
      { title: "Agricultural Heritage", text: "Pontevedra's history is closely connected to sugarcane farming and the growth of haciendas. The expansion of the sugar industry and the operation of iron steam mills helped shape the municipality's agricultural economy and the livelihoods of its communities." },
      { title: "Religious Heritage", text: "Religious institutions played an important role in Pontevedra's early development. From visitas and missions to the establishment of a parish, faith and church-centered communities became part of the town's historical and cultural identity." },
      { title: "Community & Daily Life", text: "Pontevedra's lowland and upland communities have been shaped by agriculture, shared land, and local livelihoods. The history of the Legua Communal reflects the importance of land and community relationships in the lives of residents." },
      { title: "Local Identity & Traditions", text: "Pontevedra's identity developed through its changing settlements, from Marayo to the municipality known today. Its history reflects the experiences of different communities, including the Mampunay communities in the uplands, and the continuing development of the town." },
      { title: "Education & Progress", text: "Education became an important part of Pontevedra's development, including the establishment of St. Michael Academy in 1964. Schools and local institutions contributed to the growth and progress of the municipality." },
      { title: "Industry & Livelihood", text: "Beyond farming, Pontevedra's development was supported by agricultural enterprises and industries, including the lime factory that began operating in 1969. These industries contributed to local economic activity and supported nearby sugar centrals." },
    ],
    closingHeading: "A Heritage That Continues",
    closing: "Pontevedra's culture and lifestyle are rooted in its historical journey—from Spanish colonial settlements and agricultural expansion to local governance, education, and post-war development. Its heritage remains connected to the land, the experiences of its communities, and the traditions passed from one generation to the next.",
  },
  fil: {
    introduction: "Tuklasin ang pamanang pangkultura at tradisyonal na pamumuhay sa Pontevedra, Negros Occidental, na hinubog ng kolonyal nitong nakaraan, pag-unlad ng agrikultura, at mga pamayanang nagkakaisa. Mula sa unang pamayanan ng Marayo hanggang sa paglago nito bilang bayang agrikultural, ipinakikita ng pagkakakilanlan ng Pontevedra ang kasaysayan ng pananampalataya, kasipagan, edukasyon, at pagtutulungan.\n\nMalaki ang naging papel ng malalawak na taniman ng tubo, mga makasaysayang asyenda, institusyong panrelihiyon, at mga pamayanang nasa kabundukan sa paghubog ng buhay ng mga mamamayan. Ipinagpapatuloy ngayon ng Pontevedra ang pamana ng kasaysayan nito sa pamamagitan ng mga tradisyong agrikultural, pagpapahalaga sa pamayanan, at ugnayan sa lupain.",
    topicsHeading: "Pamanang Pangkultura at mga Tradisyon",
    topics: [
      { title: "Pamanang Agrikultural", text: "Malapit na nakaugnay ang kasaysayan ng Pontevedra sa pagtatanim ng tubo at paglago ng mga asyenda. Nakatulong ang paglawak ng industriya ng asukal at pagpapatakbo ng mga gilingan na pinatatakbo ng makinang-singaw at bakal sa paghubog ng ekonomiyang agrikultural ng bayan at kabuhayan ng mga pamayanan nito." },
      { title: "Pamanang Panrelihiyon", text: "Mahalaga ang naging papel ng mga institusyong panrelihiyon sa maagang pag-unlad ng Pontevedra. Mula sa mga visita at misyon hanggang sa pagtatatag ng parokya, naging bahagi ng pagkakakilanlang pangkasaysayan at pangkultura ng bayan ang pananampalataya at mga pamayanang nakasentro sa simbahan." },
      { title: "Pamayanan at Pang-araw-araw na Buhay", text: "Hinubog ng agrikultura, pinagsasaluhang lupain, at lokal na kabuhayan ang mga pamayanan sa kapatagan at kabundukan ng Pontevedra. Ipinakikita ng kasaysayan ng Legua Communal ang kahalagahan ng lupa at ugnayan ng pamayanan sa buhay ng mga residente." },
      { title: "Lokal na Pagkakakilanlan at mga Tradisyon", text: "Umunlad ang pagkakakilanlan ng Pontevedra kasabay ng pagbabago ng mga pamayanan nito, mula Marayo hanggang sa bayang kilala ngayon. Sinasalamin ng kasaysayan nito ang mga karanasan ng iba't ibang pamayanan, kabilang ang mga Mampunay sa kabundukan, at ang patuloy na pag-unlad ng bayan." },
      { title: "Edukasyon at Pag-unlad", text: "Naging mahalagang bahagi ng pag-unlad ng Pontevedra ang edukasyon, kabilang ang pagtatatag ng St. Michael Academy noong 1964. Nakatulong ang mga paaralan at lokal na institusyon sa pagsulong at paglago ng bayan." },
      { title: "Industriya at Kabuhayan", text: "Bukod sa pagsasaka, sinuportahan din ng mga negosyong agrikultural at industriya ang pag-unlad ng Pontevedra, kabilang ang pagawaan ng apog na nagsimulang magpatakbo noong 1969. Nakatulong ang mga industriyang ito sa lokal na ekonomiya at nagsuplay sa mga kalapit na pagawaan ng asukal." },
    ],
    closingHeading: "Pamana na Patuloy na Nabubuhay",
    closing: "Nakasandig sa makasaysayang paglalakbay ng Pontevedra ang kultura at pamumuhay nito—mula sa mga pamayanang Espanyol at paglawak ng agrikultura hanggang sa lokal na pamamahala, edukasyon, at pag-unlad matapos ang digmaan. Nananatiling kaugnay ng lupain, mga karanasan ng mga pamayanan, at mga tradisyong ipinapasa sa bawat salinlahi ang pamana nito.",
  },
};

export function getCultureSectionContent(language: Language): CultureSectionContent {
  return cultureSectionContent[language];
}

const infoSectionTranslations: Record<string, string> = {
  about: "Ang Pontevedra ay isang first-class na bayan sa ikaapat na distrito ng kongreso at nagsisilbing sentro ng agrikultura at industriyang pang-agrikultura sa Gitnang Negros. Nasa 122.8694° silangan at 10.754° hilaga ang mga koordinado nito. Apatnapung kilometro ang layo ng bayan mula sa Lungsod ng Bacolod, kung saan matatagpuan ang Kapitolyo ng Negros Occidental. Karaniwang umaabot nang humigit-kumulang isang oras ang biyahe mula sa Kapitolyo patungong Pontevedra.\nNapapaligiran ang bayan ng San Enrique at Lungsod ng La Carlota sa hilaga, Hinigaran sa timog, La Castellana sa silangan, at Kipot ng Guimaras sa kanluran.",
  history: "Nagsimula ang kasaysayan ng Pontevedra sa panahon ng pananakop ng mga Espanyol. Dumating ang mga Espanyol sa Pulo ng Negros, na noon ay kilala bilang Buglas, noong 1565. Hinati ang Negros sa walong encomienda at naitatag ang mga unang pamayanang Espanyol, kabilang ang Marayo. Dahil kakaunti ang mga pari, napasailalim ang Marayo sa ilang visita at parokya, kabilang ang Binalbagan, Tocgaguan (ngayo'y E.B. Magalona), Ilog, Hinigaran, at Bago.\nNoong 1848, napasailalim ang Negros sa mga paring Rekoleto at kalaunan ay naging lalawigang politiko-militar. Mabilis na lumawak ang industriya ng asukal at umunlad ang mga pamayanang agrikultural. Naging nagsasariling bayan ang Marayo at pinalitan ng pangalang Pontevedra sa ilalim ng patakarang reducción ng mga Espanyol, na nagtipon sa magkakahiwalay na pamayanan noong 1958. Nilabanan ito ng mga pamayanang Mampunay sa kabundukan. Mula 1868 hanggang 1870, higit pang umunlad ang mga institusyong panrelihiyon at pang-edukasyon, na may pagtatatag ng mga paaralan at pag-angat ng pamayanan mula visita tungo sa misyon at kalaunan ay parokya.\nPagsapit ng huling bahagi ng ika-19 na siglo, mayroon nang malalawak na taniman ng tubo, ilang asyenda, at labindalawang gilingan na pinatatakbo ng makinang-singaw at bakal. Noong 1895, itinalaga sa pamamagitan ng isang Royal Order ang humigit-kumulang 2,000 ektarya bilang bahagi ng Caja de Communidad, na nakilala kalaunan bilang Agricultural Colony of Antipolo. Nagwakas ang pamamahala ng mga Espanyol sa Pontevedra noong pag-aalsa sa Negros, Nobyembre 5, 1898.\nSa ilalim ng pamamahala ng mga Amerikano, pormal na itinatag ang Pontevedra bilang bayan noong Enero 31, 1901, alinsunod sa Philippine Commission Act No. 82. Nagpatuloy ang pag-unlad nito bilang pamayanang agrikultural, kasama ang unti-unting pagsulong ng pamahalaang lokal, edukasyon, at mga industriya. Naranasan din ng Pontevedra ang pananakop ng mga Hapones mula 1941 hanggang 1945; sumunod dito ang muling pagtatayo at pag-unlad matapos ang digmaan. Kabilang sa mahahalagang pangyayari ang pagtatatag ng St. Michael Academy noong 1964 at pagpapatakbo ng malaking pagawaan ng apog noong 1969, na nagsuplay sa mga pagawaan ng asukal sa Negros at mga karatig-lugar.\nMahalagang bahagi ng kasaysayang panlipunan at pang-ekonomiya ng Pontevedra ang Legua Communal. Nagmula ito sa Caja de Communidad at nagsilbing pinagsasaluhang lupang pansakahan ng mga parokyano. Sa paglipas ng panahon, dahil sa mga pagbabago sa pagmamay-ari ng lupa, namana o nakuha ng mga pribadong pamilya ang ilang bahagi nito. Naging kaugnay rin ang lugar ng mga gawaing pang-agrikultura, kabilang ang malaking taniman ng kape na itinatag ng pamilyang Uriarte noong 1947. Kalaunan, ginampanan ng pamahalaang bayan ang dating papel ng Simbahan sa pangangasiwa sa ilang bahagi ng lupang komunál at tinulungan ang mga umuupa na makamit ang pagmamay-ari sa pamamagitan ng hulugang bayad sa Land Bank of the Philippines. Saklaw ngayon ng Legua Communal ang mga upland barangay ng Burgos, Buenavista Rizal, Gomez, Mabini, at Zamora.\nHinubog ang pag-unlad ng Pontevedra ng kolonyal na kasaysayan nito, ekonomiyang agrikultural lalo na ang pagtatanim ng tubo, pabago-bagong sistema ng pagmamay-ari ng lupa, pamamahalang lokal, edukasyon, industriya, at patuloy na pag-unlad ng mga pamayanang nasa kapatagan at kabundukan.",
  culture: "Damhin ang masiglang pamayanan, mga lokal na tradisyon at pagkain, mga pista, at mga pook-pamanang pangkultura.",
  festival: "Ipagdiwang ang Kasalag Festival at iba pang kaganapang nagbibigay-buhay sa kultura ng Pontevedra.",
};

export function translateInfoSection(id: string, english: string, language: Language) {
  return language === "fil" ? (infoSectionTranslations[id] ?? english) : english;
}

const translations: Record<string, string> = {
  "Home": "Tahanan", "Welcome": "Maligayang pagdating", "Featured Destinations": "Mga Tampok na Destinasyon",
  "Introduction": "Panimula",
  "Latest Events": "Pinakabagong mga Kaganapan", "About Us": "Tungkol sa Amin", "History": "Kasaysayan",
  "History of Pontevedra": "Kasaysayan ng Pontevedra", "Culture & Lifestyle": "Kultura at Pamumuhay",
  "Festivals": "Mga Pista", "Gallery": "Galerya", "Explore": "Mag-explore", "Beaches": "Mga Dalampasigan",
  "Barangay": "Barangay", "Cafe": "Kapihan", "Heritage": "Pamanang Kultura", "Tourist Spots": "Mga Pasyalan",
  "Resorts": "Mga Resort", "Where": "Lokasyon", "Location Map": "Mapa ng Lokasyon", "Events": "Mga Kaganapan",
  "Upcoming Events": "Mga Nalalapit na Kaganapan", "Contact Us": "Makipag-ugnayan", "Contact Details": "Mga Detalye ng Pakikipag-ugnayan",
  "Travel Guide": "Gabay sa Paglalakbay", "More": "Iba pa", "Admin Sign in": "Pagpasok ng Admin",
  "Request Location": "Humiling ng Lokasyon", "Request Locations": "Humiling ng mga Lokasyon", "Search destinations": "Maghanap ng mga destinasyon",
  "Search destinations...": "Maghanap ng mga destinasyon...", "Search": "Maghanap", "Go": "Pumunta", "Filter": "Salain",
  "All": "Lahat", "See More": "Tingnan pa", "See Less": "Tingnan nang mas kaunti", "Show More": "Ipakita pa",
  "Show Less": "Ipakita nang mas kaunti", "Submit": "Isumite", "Cancel": "Kanselahin", "Close": "Isara", "Save": "I-save",
  "View Details": "Tingnan ang mga detalye", "Discover Pontevedra": "Tuklasin ang Pontevedra", "Discover": "Tuklasin",
  "Featured Festival": "Tampok na Pista", "Pontevedra Updates": "Mga Balita sa Pontevedra", "Latest News": "Pinakabagong Balita",
  "News": "Balita", "Read More": "Magbasa pa", "No results found": "Walang nahanap na resulta",
  "No events found": "Walang nahanap na kaganapan", "No destinations found": "Walang nahanap na destinasyon",
  "About": "Tungkol", "Our Heritage": "Ang Aming Pamana", "Lifestyle": "Pamumuhay",
  "Culture &": "Kultura at", "Toggle main navigation": "Buksan o isara ang pangunahing menu",
  "Philippine Standard Time:": "Pamantayang Oras ng Pilipinas:", "Loading date | Loading time": "Naglo-load ang petsa | Naglo-load ang oras",
  "Municipal Mayor": "Punong Bayan", "Municipal Vice Mayor": "Pangalawang Punong Bayan",
  "Sangguniang Bayan Member": "Miyembro ng Sangguniang Bayan", "Liga ng mga Barangay President": "Pangulo ng Liga ng mga Barangay",
  "SK Federation President": "Pangulo ng Pederasyon ng SK", "Information not available.": "Walang makuhang impormasyon.",
  "No description available.": "Walang nakasaad na paglalarawan.", "goods": "Walang nakasaad na paglalarawan.", "good": "Walang nakasaad na paglalarawan.",
  "Anything vehicle can go to this destination": "Maaaring marating ang lugar na ito gamit ang anumang sasakyan.",
  "Anything vehicle can go to this place": "Maaaring marating ang lugar na ito gamit ang anumang sasakyan.",
  "Any transportation": "Anumang uri ng sasakyan", "Motor, bus and van": "Motorsiklo, bus, at van",
  "Motor, bus, van": "Motorsiklo, bus, at van", "Motor, bus, and van": "Motorsiklo, bus, at van",
  "Motor, van, bus": "Motorsiklo, van, at bus", "Motor, van, and bus": "Motorsiklo, van, at bus",
  "Motor or Car": "Motorsiklo o kotse",
  "I recommend using motor to this place because of its small entrance": "Inirerekomenda ang pagsakay sa motorsiklo dahil makitid ang pasukan sa lugar na ito.",
  "Open Map": "Buksan ang Mapa", "Start Exploring": "Simulang Tumuklas",
  "Explore destinations, events, places to stay, and local travel information in one place.": "Tuklasin sa iisang lugar ang mga destinasyon, kaganapan, matutuluyan, at lokal na impormasyon sa paglalakbay.",
  "Pontevedra, Negros Occidental, Republic of the Philippines.": "Pontevedra, Negros Occidental, Republika ng Pilipinas.",
  "Loading date": "Naglo-load ang petsa", "Loading time": "Naglo-load ang oras",
  "View Location Map": "Tingnan ang Mapa ng Lokasyon", "Choose a resource from the dropdown to view its location on the map.": "Pumili ng mapagkukunan sa listahan upang makita ang lokasyon nito sa mapa.",
  "Location Type": "Uri ng Lokasyon", "No records found": "Walang nahanap na tala", "My Location": "Aking Lokasyon",
  "View gallery image": "Tingnan ang larawan sa galerya",
  "Pontevedra photo gallery": "Galerya ng mga larawan ng Pontevedra", "Close enlarged image": "Isara ang pinalaking larawan",
  "Previous gallery image": "Naunang larawan sa galerya", "Next gallery image": "Susunod na larawan sa galerya",
  "Date": "Petsa", "N/A": "Wala", "Show": "Ipakita", "enlarged": "pinalaki",
  "Pontevedra is a first (1st) Class municipality in the fourth (4th) congressional district, which serves as an agricultural and agro-industrial hub in Central Negros. The specific Global Positioning System (GPS) of the Municipality of Pontevedra is 122.8694°E (longitude) and 10.754°N (latitude). The town is forty kilometers (40 km) from Bacolod City where the Provincial Capitol of Negros Occidental is situated. The traveling time from Provincial Capitol to Pontevedra typically takes approximately one hour.\nFor the administrative boundaries, the municipality is bounded in the north by the Municipality of San Enrique and the City of La Carlota, in the south by Municipality of Hinigaran, in the east by the Municipality of La Castellana, and in the west by the Guimaras Strait.": "Ang Pontevedra ay isang first-class na bayan sa ikaapat na distrito ng kongreso at nagsisilbing sentro ng agrikultura at industriyang pang-agrikultura sa Gitnang Negros. Matatagpuan ito sa 122.8694° silangan at 10.754° hilaga. May 40 kilometro ang layo nito mula sa Lungsod ng Bacolod, kung saan naroroon ang Kapitolyo ng Negros Occidental. Karaniwang inaabot ng humigit-kumulang isang oras ang biyahe mula sa Kapitolyo patungong Pontevedra.\nNapapaligiran ang bayan ng San Enrique at Lungsod ng La Carlota sa hilaga, Hinigaran sa timog, La Castellana sa silangan, at Kipot ng Guimaras sa kanluran.",
  "The history of Pontevedra is traced back from the Spanish colonial period, when the Spaniards arrived in Negros Island (known as Buglas), in 1565.": "Nagsimula ang kasaysayan ng Pontevedra noong panahon ng pananakop ng mga Espanyol, nang dumating sila sa Pulo ng Negros (na kilala noon bilang Buglas) noong 1565.",
  "Experience warm community life, local traditions, food, festivals, and heritage routes.": "Damhin ang masiglang pamayanan, mga lokal na tradisyon at pagkain, mga pista, at mga pook-pamanang pangkultura.",
  "The municipality of Pontevedra, Negros Occidental": "Bayan ng Pontevedra, Negros Occidental", "Municipality of Pontevedra": "Bayan ng Pontevedra",
  "Name": "Pangalan", "Email": "Email", "Phone": "Telepono", "Message": "Mensahe", "Subject": "Paksa",
  "Your name": "Iyong pangalan", "Enter your name": "Ilagay ang iyong pangalan", "Enter your email": "Ilagay ang iyong email",
  "Enter your message": "Ilagay ang iyong mensahe", "Send": "Ipadala", "Send Message": "Ipadala ang Mensahe",
  "Get in touch": "Makipag-ugnayan sa amin", "Thank you": "Salamat",
  "Loading...": "Naglo-load...", "Loading": "Naglo-load", "Error": "May error", "Success": "Tagumpay",
  "Previous": "Nakaraan", "Next": "Susunod", "Previous destination": "Nakaraang destinasyon", "Next destination": "Susunod na destinasyon",
  "Open map": "Buksan ang mapa", "Get directions": "Kumuha ng direksyon", "View on map": "Tingnan sa mapa",
  "Choose a category": "Pumili ng kategorya", "Select a destination": "Pumili ng destinasyon", "No image available": "Walang larawang magagamit",
  "There are no published festivals to explore right now. Please check back soon.": "Wala pang nailalathalang pista na matutuklasan sa ngayon. Bumalik muli sa susunod.",
  "Celebrations are coming soon": "Malapit nang magkaroon ng mga pagdiriwang",
  "Copyright 2026 Municipality of Pontevedra. All Rights Reserved.": "Karapatang-ari 2026 Bayan ng Pontevedra. Nakalaan ang lahat ng karapatan.",
  "Republic of the Philippines": "Republika ng Pilipinas",
  "Request a Location": "Humiling ng Lokasyon", "Accessibility": "Accessibility",
  "Close accessibility settings": "Isara ang mga setting ng accessibility", "Text size": "Laki ng teksto",
  "Decrease text size": "Paliitin ang teksto", "Increase text size": "Palakihin ang teksto",
  "High contrast": "Mataas na contrast", "Highlight links": "I-highlight ang mga link", "Readable font": "Madaling basahing font",
  "Reduce motion": "Bawasan ang galaw", "Large cursor": "Malaking cursor", "More settings": "Iba pang setting",
  "Increase line spacing": "Dagdagan ang pagitan ng mga linya", "Increase text spacing": "Dagdagan ang pagitan ng mga salita",
  "Keyboard navigation": "Pag-navigate gamit ang keyboard", "Tab: next item · Shift + Tab: previous item · Enter: activate · Space: toggle or activate · Escape: close a panel or dialog.": "Tab: susunod na item · Shift + Tab: naunang item · Enter: piliin · Space: i-toggle o piliin · Escape: isara ang panel o dialog.",
  "Reset accessibility settings": "I-reset ang mga setting ng accessibility", "Keyboard shortcut: Ctrl + F2": "Shortcut sa keyboard: Ctrl + F2",
  "No matches found.": "Walang nahanap na tugma.", "More to experience": "Iba pang maaaring maranasan", "Other Festivals": "Iba pang mga Pista",
  "Map Access": "Pagtingin sa Mapa", "Select Locations": "Pumili ng mga Lokasyon", "No news posted yet.": "Wala pang nailalathalang balita.",
  "Mark Your Calendar": "Ilagay sa Iyong Kalendaryo", "No upcoming events yet.": "Wala pang nalalapit na kaganapan.",
  "EXPERIENCE PONTEVEDRA": "DAMHIN ANG PONTEVEDRA", "No gallery images uploaded yet.": "Wala pang larawang na-upload sa galerya.",
  "CONTACT US": "MAKIPAG-UGNAYAN", "Email:": "Email:", "Phone:": "Telepono:", "Description": "Paglalarawan",
  "Products and Services": "Mga Produkto at Serbisyo", "Information": "Impormasyon", "Accommodations and Services": "Matutuluyan at Serbisyo",
  "Visitor Details": "Mga Detalye para sa Bisita", "Location": "Lokasyon", "Category": "Kategorya", "Facebook Page": "Pahina sa Facebook",
  "Contact Email": "Email para sa Pakikipag-ugnayan", "Getting There": "Paano Makakarating", "Official Tourism Portal": "Opisyal na Portal ng Turismo",
  "Plan Your Trip To Pontevedra": "Planuhin ang Iyong Paglalakbay sa Pontevedra", "City of Gentle People": "Lungsod ng Magiliw na Mamamayan",
  "Quick Links": "Mabilisang mga Link", "Visitor Guide": "Gabay para sa mga Bisita", "Contact": "Pakikipag-ugnayan",
  "Municipal Tourism Office": "Tanggapan ng Turismo ng Bayan", "Public": "Publiko",
  "Know a spot that should be on our map? Send us the address and we'll take it from there.": "May alam ka bang lugar na dapat idagdag sa mapa? Ipadala sa amin ang address at kami na ang bahala.",
  "Know a spot that should be on our map? Send us the address and": "May alam ka bang lugar na dapat idagdag sa mapa? Ipadala sa amin ang address at",
  "we'll take it from there.": "kami na ang bahala.", "Enter your request or additional details here...": "Ilagay dito ang iyong kahilingan o karagdagang detalye...",
  "Submit Request": "Isumite ang Kahilingan",
  "Address": "Tirahan", "Description / Request Details": "Paglalarawan / Mga Detalye ng Kahilingan", "Barangay or full address": "Barangay o buong address",
  "Your location request was received. A confirmation email has been sent.": "Natanggap na ang iyong kahilingan para sa lokasyon. Nagpadala kami ng email ng kumpirmasyon.",
  "We couldn't submit your request. Please try again.": "Hindi namin maisumite ang iyong kahilingan. Pakisubukan muli.",
  "Plan your visit": "Planuhin ang iyong pagbisita", "Plan Your Visit": "Planuhin ang Iyong Pagbisita",
  "Open accessibility settings": "Buksan ang mga setting ng accessibility",
  "BEACHES": "MGA DALAMPASIGAN", "RESORTS": "MGA RESORT", "BARANGAY": "BARANGAY", "CAFE": "KAPIHAN",
  "HERITAGE": "PAMANA", "TOURIST ATTRACTIONS": "MGA PASYALAN", "ABOUT PONTEVEDRA": "TUNGKOL SA PONTEVEDRA",
  "See more": "Tingnan pa", "See less": "Tingnan nang mas kaunti", "Explore Pontevedra": "Tuklasin ang Pontevedra",
  "Local Communities": "Mga Lokal na Pamayanan", "Where To Stay": "Matutuluyan", "Food Stops": "Mga Kainan",
  "Culture And History": "Kultura at Kasaysayan", "All Beaches": "Lahat ng Dalampasigan", "All Barangays": "Lahat ng Barangay",
  "All Resorts": "Lahat ng Resort", "All Cafes": "Lahat ng Kapihan", "All Heritage Sites": "Lahat ng Pook-Pamana",
  "All Tourist Attractions": "Lahat ng Pasyalan",
  "View beach and coastal destinations around Pontevedra, with barangay details and quick map access for trip planning.": "Tingnan ang mga dalampasigan at baybaying destinasyon sa Pontevedra, kasama ang mga detalye ng barangay at mabilisang pagtingin sa mapa para sa pagpaplano ng biyahe.",
  "Browse Pontevedra barangays and open map searches for local community routes and nearby destinations.": "Tingnan ang mga barangay ng Pontevedra at maghanap sa mapa ng mga ruta sa pamayanan at kalapit na destinasyon.",
  "View resort and stay options for visitors planning overnight trips, family breaks, and coastal routes.": "Tingnan ang mga resort at matutuluyan para sa mga planong magdamag, bakasyon ng pamilya, at mga ruta sa baybayin.",
  "Find cafe and food stop categories for breaks, snacks, and local refreshments during your trip.": "Maghanap ng mga kapihan at kainan para sa pahinga, meryenda, at lokal na pampalamig habang bumibiyahe.",
  "Explore faith, civic, and cultural heritage stops connected to Pontevedra stories and traditions.": "Tuklasin ang mga pook-panrelihiyon, pampamayanan, at pangkulturang pamana na kaugnay ng mga kuwento at tradisyon ng Pontevedra.",
  "See notable places, routes, and local attractions that visitors can include in a Pontevedra itinerary.": "Tingnan ang mahahalagang lugar, ruta, at lokal na pasyalan na maaaring isama sa paglalakbay sa Pontevedra.",
  "Discover the beautiful beaches of Pontevedra with exact geolocation pins and scenic travel notes.": "Tuklasin ang magagandang dalampasigan ng Pontevedra sa tulong ng eksaktong lokasyon sa mapa at mga tala para sa paglalakbay.",
  "Find relaxing resorts, nearby routes, and visitor-friendly vacation stops around Pontevedra.": "Maghanap ng mga resort na mainam paglibangan, mga kalapit na ruta, at mga lugar-bakasyunang angkop sa mga bisita sa Pontevedra.",
  "Browse Pontevedra barangays and discover local community destinations by area.": "Tingnan ang mga barangay ng Pontevedra at tuklasin ang mga lokal na destinasyon sa bawat lugar.",
  "Connect with local cafes and food stops that make every tourism route easier to enjoy.": "Kilalanin ang mga lokal na kapihan at kainan na nagpapasaya sa bawat ruta ng pamamasyal.",
  "Explore churches, landmarks, stories, and cultural destinations with accurate place data.": "Tuklasin ang mga simbahan, palatandaan, kuwento, at pook-pangkultura gamit ang tumpak na impormasyon ng mga lugar.",
  "See notable places, community stops, and local attractions for better trip planning.": "Tingnan ang mahahalagang lugar, hintuan sa pamayanan, at lokal na pasyalan para mas maplanong mabuti ang biyahe.",
};

export function translateText(value: string, language: Language): string {
  if (language === "en") return value;
  const galleryImageMatch = value.match(/^View gallery image (\d+) enlarged$/);
  if (galleryImageMatch) return `Tingnan ang pinalaking larawan ${galleryImageMatch[1]} sa galerya`;
  const exact = translations[value.trim()];
  if (exact) return value.replace(value.trim(), exact);
  return value;
}

export function translateDatabaseContent(value: string, language: Language): string {
  if (language === "en" || !value.trim()) return value;
  const translated = translateText(value, language);
  return translated === value ? "" : translated;
}

const translatableAttributes = ["aria-label", "aria-description", "title", "placeholder", "alt"] as const;

function localize(node: ReactNode, language: Language): ReactNode {
  if (typeof node === "string") return translateText(node, language);
  if (Array.isArray(node)) return node.map((child) => localize(child, language));
  if (!isValidElement<Record<string, unknown>>(node)) return node;
  const props = { ...node.props };
  for (const attribute of translatableAttributes) {
    if (typeof props[attribute] === "string") props[attribute] = translateText(props[attribute] as string, language);
  }
  if (props.children !== undefined) props.children = localize(props.children as ReactNode, language);
  return cloneElement(node, props);
}

export function LanguageLocalizer({ language, children }: { language: Language; children: ReactNode }) {
  return <>{localize(Children.toArray(children), language)}</>;
}

export function useLanguagePreference() {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("pontevedra-language");
      if (saved === "en" || saved === "fil") setLanguage(saved);
    } catch { /* Keep English when browser storage is unavailable. */ }
  }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const changeLanguage = (nextLanguage: Language) => {
    try { localStorage.setItem("pontevedra-language", nextLanguage); } catch { /* Language remains active for this visit. */ }
    setLanguage(nextLanguage);
  };
  return [language, changeLanguage] as const;
}
