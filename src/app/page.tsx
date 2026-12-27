"use client";

import { useEffect, useState, FormEvent, useRef, useCallback } from "react";
import json_route from "@/config/json_route.json";
import { Fetch_to } from "@/utilities";
import Image from "next/image";
import AccessibilityWidget from "@/components/accessibility-widget";
import { getCultureSectionContent, LanguageLocalizer, translateDatabaseContent, translateInfoSection, useLanguagePreference } from "@/lib/language";
import { getDatabaseFieldTranslation } from "@/lib/database-translations";
import heritageStyles from "./heritage.module.css";
import { createPortal } from "react-dom";

type Transportation = {
  type: string;
  description: string;
  description_fil?: string;
};

type Destination = {
  id: number;
  name: string;
  location: string;
  description: string;
  description_fil?: string;
  history: string;
  history_fil?: string;
  images: string[];
  iframeLink: string;
  facebookPage: string;
  gmail: string;
  transportations: Transportation[];
  productsAndServices?: string;
  information?: string;
  information_fil?: string;
  productsAndServicesFil?: string;
  accommodationsAndServicesFil?: string;
  accommodationsAndServices?: string;
};

type SelectedDestination = Destination & {
  category: string;
};

type RawRow = Record<string, unknown>;

function readOptionalText(row: RawRow, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (Array.isArray(value)) {
      const text = value
        .map((item) => typeof item === "string" ? item.trim() : "")
        .filter(Boolean)
        .join("\n");
      if (text) return text;
    }
  }
  return "";
}

const menuItems = [
  {
    label: "Home",
    href: "#home",
    links: [
      ["Welcome", "#home"],
    ],
  },
  {
    label: "About Us",
    href: "#about",
    links: [
      ["History", "#history"],
      ["Culture & Lifestyle", "#culture"],
      ["Festivals", "#festival"],
      ["Gallery", "#gallery"],
    ],
  },
  {
    label: "Explore",
    href: "#explore",
    links: [
      ["Featured Destinations", "#explore"],
      ["Beaches", "#beaches"],
      ["Barangay", "#barangay"],
      ["Cafe", "#cafe"],
      ["Heritage", "#heritage"],
      ["Tourist Spots", "#tourist"],
      ["Resorts", "#resorts"],
    ],
  },
  {
    label: "Where",
    href: "#stay",
    links: [
      ["Location Map", "#stay"],
    ],
  },
  {
    label: "Events",
    href: "#events",
    links: [
      ["Upcoming Events", "#events"],
    ],
  },
  {
    label: "Contact Us",
    href: "#contact",
    links: [
      ["Contact Details", "#contact"],
      ["Travel Guide", "#footer"],
    ],
  },
  {
    label: "More",
    href: "#",
    links: [
      ["Admin Sign in", "/auth/sign-in"],
    ],
  },
];

const places = [
  {
    title: "BEACHES",
    href: "#beaches",
    desc: "Discover the beautiful beaches of Pontevedra with exact geolocation pins and scenic travel notes.",
    category: "Beaches",
    fallback: "from-[#235c71] via-[#d7c082] to-[#0d3324]",
  },
  {
    title: "RESORTS",
    href: "#resorts",
    desc: "Find relaxing resorts, nearby routes, and visitor-friendly vacation stops around Pontevedra.",
    category: "Resort",
    fallback: "from-[#174334] via-[#79a96f] to-[#e7d8b0]",
  },
  {
    title: "BARANGAY",
    href: "#barangay",
    desc: "Browse Pontevedra barangays and discover local community destinations by area.",
    category: "Barangay",
    fallback: "from-[#1e4c38] via-[#8fb36d] to-[#d8c371]",
  },
  {
    title: "CAFE",
    href: "#cafe",
    desc: "Connect with local cafes and food stops that make every tourism route easier to enjoy.",
    category: "Cafe",
    fallback: "from-[#4a2f1d] via-[#b27a3c] to-[#f1dcb8]",
  },
  {
    title: "HERITAGE",
    href: "#heritage",
    desc: "Explore churches, landmarks, stories, and cultural destinations with accurate place data.",
    category: "Heritage",
    fallback: "from-[#2f342e] via-[#8d9a86] to-[#d5c8a6]",
  },
  {
    title: "TOURIST ATTRACTIONS",
    href: "#tourist",
    desc: "See notable places, community stops, and local attractions for better trip planning.",
    category: "Tourist Spot",
    fallback: "from-[#1f5d76] via-[#92b7b9] to-[#e2c478]",
  },
];

const infoSections = [
  ["about", "ABOUT PONTEVEDRA", "Pontevedra is a first (1st) Class municipality in the fourth (4th) congressional district, which serves as an agricultural and agro-industrial hub in Central Negros. The specific Global Positioning System (GPS) of the Municipality of Pontevedra is 122.8694°E (longitude) and 10.754°N (latitude). The town is forty kilometers (40 km) from Bacolod City where the Provincial Capitol of Negros Occidental is situated. The traveling time from Provincial Capitol to Pontevedra typically takes approximately one hour.\nFor the administrative boundaries, the municipality is bounded in the north by the Municipality of San Enrique and the City of La Carlota, in the south by Municipality of Hinigaran, in the east by the Municipality of La Castellana, and in the west by the Guimaras Strait."],
  ["history", "History of Pontevedra", "The history of Pontevedra is traced back from the Spanish colonial period, when the Spaniards arrived in Negros Island (known as Buglas), in 1565. Negros was divided into eight encomiendas, establishing the early Spanish settlements including Marayo. Due to the limited number of priests, Marayo was placed under the jurisdiction of several visitas and parishes, including Binalbagan, Tocgaguan (now E.B Magalona), Ilog, Hinigaran, and Bago.\nIn 1848, when Negros was placed under the Recollect Friars and later became a politico-military province. The sugar industry expanded rapidly. This expansion contributed to the growth of agricultural communities. Marayo became an autonomous town and was renamed Pontevedra through Spanish reducción policy which led to the consolidation of scattered settlements in 1958. The policy encountered resistance from the Mampunay communities in the uplands. Furthermore, from 1868 to 1870, Pontevedra’s religious and educational institutions developed further, including the establishment of schools and the elevation of the settlement from visita to mission and eventually to parish.\nBy the late nineteenth century, Pontevedra had developed extensive sugarcane plantations, several haciendas, and twelve iron steam mills. In 1895, approximately 2,000 hectares were designated through a Royal Order as part of the Caja de Communidad, which later became known as the Agricultural Colony of Antipolo. The Spanish rule in Pontevedra ended during the Negros uprising on November 5, 1898.\nUnder the American rule, Pontevedra was formally established as a municipality on January 31, 1901, pursuant to Philippine Commission Act No. 82. The municipality continued to develop as an agricultural community, while local government, education, and industries gradually progressed. Pontevedra was also affected by the Japanese occupation from 1941 to 1945, after which post-war reconstruction and development resumed. Among the notable developments were the establishment of St. Michael Academy in 1964 and the operation of a major lime factory in 1969, which supplied sugar centrals in Negros and nearby areas.\nA significant part of Pontevedra’s socio-economic history is the Legua Communal, which originated from the Caja de Communidad and served as a common agricultural area for parishioners. Over time, changes in land tenure resulted in portions of the land being inherited or acquired by private families. The area also became associated with agricultural enterprises, including a large coffee plantation established by the Uriarte family in 1947. Eventually, the municipal government assumed the role formerly held by the Church in administering portions of the communal lands and facilitated arrangements for occupant-lessees to acquire land through amortization with the Land Bank of the Philippines. Today, the Legua Communal encompasses the upland barangays of Burgos, Buenavista Rizal, Gomez, Mabini, and Zamora.\nOverall, Pontevedra’s development has been shaped by its colonial history, agricultural economy, particularly sugarcane production, changing land-tenure arrangements, local governance, education, industry, and the continuing development of its lowland and upland communities."],
  ["culture", "Culture & Lifestyle", "Experience warm community life, local traditions, food, festivals, and heritage routes.\n\nDiscover the rich cultural heritage and traditional way of life of Pontevedra, Negros Occidental. Shaped by its agricultural roots, Spanish colonial history, and strong community values, Pontevedra reflects a lifestyle built on hard work, faith, cooperation, and pride in its local identity.\n\nFrom its historic sugarcane fields to its close-knit communities, Pontevedra continues to preserve the traditions and experiences that define its people. Its culture tells a story of resilience, unity, and a deep connection to the land — a heritage that continues to inspire generations."],
  ["festival", "Festivals", "Celebrate Kasalag Festival and other events that bring Pontevedra culture to life."],
];

const municipalOfficials = [
  ["Municipal Mayor", "Joemar A. Alonso"],
  ["Municipal Vice Mayor", "Ma. Silveria A. Gilbor"],
  ["Sangguniang Bayan Member", "Giacomo Alonso"],
  ["Sangguniang Bayan Member", "Cecilia Garita"],
  ["Sangguniang Bayan Member", "Elmo Gavituya"],
  ["Sangguniang Bayan Member", "Arnold Lamela"],
  ["Sangguniang Bayan Member", "Armando Ea"],
  ["Sangguniang Bayan Member", "Jonathan Bayona"],
  ["Sangguniang Bayan Member", "Dan Perez"],
  ["Sangguniang Bayan Member", "Jimmy Gavan"],
  ["Liga ng mga Barangay President", "Edgar Siando"],
  ["SK Federation President", "Remar Lascano"],
];

const heritageSectionImages: Record<string, string> = {
  about: "/pontevedra-welcome-banner.png",
  history: "/images/pontevedra-municipal-hall.jpg",
  culture: "/images/pontevedra-culture-lifestyle.jpg",
};

function HeritageCard({
  id, image, imageAlt, label, heading, text, previewLength, revealed, selected, onSelect, onSeeMore,
}: {
  id: string; image: string; imageAlt: string; label: string; heading: string;
  text: string; previewLength: number; revealed: boolean; selected: boolean; onSelect: () => void; onSeeMore: () => void;
}) {
  const hasMoreText = text.length > previewLength;
  return (
    <article id={id === "about" ? undefined : id} onClick={onSelect} className={`${heritageStyles.card} ${revealed ? heritageStyles.cardRevealed : ""}`}>
      <div className={heritageStyles.imageWrap}>
        <img src={image} alt={imageAlt} className={heritageStyles.image} />
      </div>
      <div className={heritageStyles.cardContent}>
        <button type="button" className={heritageStyles.cardLabel} onClick={onSelect} aria-pressed={selected} aria-label={`Use ${label} as the heritage section background`}><span />{label}<span /></button>
        <h3 className={heritageStyles.cardTitle}>{id === "about" ? heading : "of Pontevedra"}</h3>
        <p id={`${id}-description`} className={heritageStyles.cardDescription}>
          {hasMoreText ? `${text.slice(0, previewLength).trimEnd()}…` : text}
        </p>
        {hasMoreText ? (
          <button type="button" onClick={(event) => { event.stopPropagation(); onSeeMore(); }} className={heritageStyles.cardButton} aria-haspopup="dialog">
            See More<span aria-hidden="true">→</span>
          </button>
        ) : null}
      </div>
    </article>
  );
}

type NewsItem = {
  id: number;
  title: string;
  text: string;
  text_fil: string;
  date: string;
  locationsType: string;
  locationId: number | null;
  image: string;
};

type EventItem = {
  id: number;
  title: string;
  text: string;
  text_fil: string;
  image: string;
  date: string;       // formatted display date, e.g. "JUN 25"
  rawDate: string;    // original date string, for sorting
  locationsType: string;
  locationId: number | null;
};

type PublishedFestival = {
  id: number;
  name: string;
  image_url: string | null;
  short_description: string;
  short_description_fil?: string;
  details: string;
  details_fil?: string;
  status: "published" | "draft";
  featured: boolean;
  created_at: string;
  updated_at: string;
};

function festivalAsDestination(festival: PublishedFestival): Destination {
  return {
    id: festival.id,
    name: festival.name,
    location: "Pontevedra, Negros Occidental",
    description: festival.short_description,
    description_fil: festival.short_description_fil,
    history: festival.details,
    history_fil: festival.details_fil,
    images: festival.image_url ? [festival.image_url] : [],
    iframeLink: "",
    facebookPage: "",
    gmail: "",
    transportations: [],
  };
}

type GalleryImage = {
  id: number;
  image_link: string;
};



const footerLinks = [
  ["Home", "#home"],
  ["About Us", "#about"],
  ["Explore", "#explore"],
  ["Where", "#stay"],
  ["Events", "#events"],
  ["Contact Us", "#contact"],
];

const visitorLinks = [
  ["Beaches", "#beaches"],
  ["Barangay", "#barangay"],
  ["Resorts", "#resorts"],
  ["Cafe", "#cafe"],
  ["Heritage", "#heritage"],
  ["Tourist Spots", "#tourist"],
  ["Location Map", "#stay"],
];

const footerSocialLinks = [
  {
    label: "Facebook",
    href: "https://facebook.com/profile.php?id=61556156150823",
    icon: "facebook",
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/municipalityofpontevedra/",
    icon: "instagram",
  },
  {
    label: "Email Pontevedra Tourism Office",
    href: "mailto:cherrymaesermonia848@gmail.com",
    icon: "email",
  },
  {
    label: "Call Pontevedra Tourism Office",
    href: "tel:+639707833081",
    icon: "phone",
  },
];

function FooterSocialIcon({ name }: { name: string }) {
  const common = {
    "aria-hidden": true as const,
    className: "size-5",
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
    viewBox: "0 0 24 24",
  };

  if (name === "facebook") {
    return <svg {...common} fill="currentColor" stroke="none"><path d="M13.2 21v-8.2H16l.4-3.2h-3.2V7.5c0-.9.3-1.5 1.6-1.5h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7v3.2h2.8V21h3.4Z" /></svg>;
  }
  if (name === "instagram") {
    return <svg {...common}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.7" cy="6.6" r=".8" fill="currentColor" stroke="none" /></svg>;
  }
  if (name === "phone") {
    return <svg {...common}><path d="M21 16.5v3a1.5 1.5 0 0 1-1.6 1.5A18.8 18.8 0 0 1 11.2 18a18.5 18.5 0 0 1-5.7-5.7 18.8 18.8 0 0 1-3-8.2A1.5 1.5 0 0 1 4 2.5h3a1.5 1.5 0 0 1 1.5 1.3c.1 1 .4 1.9.7 2.8a1.5 1.5 0 0 1-.3 1.6L7.6 9.5a15 15 0 0 0 6.9 6.9l1.3-1.3a1.5 1.5 0 0 1 1.6-.3c.9.3 1.8.6 2.8.7a1.5 1.5 0 0 1 .8 1Z" /></svg>;
  }
  if (name === "email") {
    return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
  }
  return null;
}

function FadeImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [src]);

  return (
    <img
      src={src}
      alt={alt}
      onLoad={() => setLoaded(true)}
      className={`transition-opacity duration-500 ease-in-out ${
        loaded ? "opacity-100" : "opacity-0"
      } ${className ?? ""}`}
    />
  );
}

export default function Home() {
  const [language, changeLanguage] = useLanguagePreference();
  const [placeIndex, setPlaceIndex] = useState(0);
  const [now, setNow] = useState<Date | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [destinationCarouselIndexes, setDestinationCarouselIndexes] = useState<Record<string, number>>({});
  const destinationCarouselRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const destinationCarouselProgrammaticTokensRef = useRef<Record<string, number>>({});
  const [expandedInfoSections, setExpandedInfoSections] = useState<Record<string, boolean>>({});
  const [selectedHeritageId, setSelectedHeritageId] = useState("about");
  const [openHeritageModal, setOpenHeritageModal] = useState<"about" | "history" | "culture" | null>(null);
  const [revealedInfoSections, setRevealedInfoSections] = useState<Record<string, boolean>>({});
  const animationRunRef = useRef<Record<string, number>>({});
  const [expandedDestinationText, setExpandedDestinationText] = useState<Record<string, boolean>>({});
  const [selectedDestination, setSelectedDestination] = useState<SelectedDestination | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedMenuChoice, setSelectedMenuChoice] = useState<string | null>(null);
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);
  const [beachDestinations, setBeachDestinations] = useState<Destination[]>([]);
  const [barangayDestinations, setBarangayDestinations] = useState<Destination[]>([]);
  const [resortDestinations, setResortDestinations] = useState<Destination[]>([]);
  const [cafeDestinations, setCafeDestinations] = useState<Destination[]>([]);
  const [heritageDestinations, setHeritageDestinations] = useState<Destination[]>([]);
  const [touristDestinations, setTouristDestinations] = useState<Destination[]>([]);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<EventItem[]>([]);
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
  const [publishedFestivals, setPublishedFestivals] = useState<PublishedFestival[]>([]);
  const [festivalCarouselPage, setFestivalCarouselPage] = useState(0);
  const [festivalCardsPerPage, setFestivalCardsPerPage] = useState(4);
  const [galleryViewerIndex, setGalleryViewerIndex] = useState<number | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const selectHeritageBackground = (id: string) => {
    if (id === selectedHeritageId) return;
    setSelectedHeritageId(id);
  };

  useEffect(() => {
    if (!openHeritageModal) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenHeritageModal(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [openHeritageModal]);

  useEffect(() => {
    const updateFestivalCardsPerPage = () => {
      setFestivalCardsPerPage(window.innerWidth < 640 ? 1 : window.innerWidth < 1024 ? 2 : 4);
    };
    updateFestivalCardsPerPage();
    window.addEventListener("resize", updateFestivalCardsPerPage);
    return () => window.removeEventListener("resize", updateFestivalCardsPerPage);
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (isMobileMenuOpen) document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isMobileMenuOpen]);

  const triggerInfoAnimation = useCallback((id: string) => {
    if (!["about", "history", "culture"].includes(id)) return;

    const run = (animationRunRef.current[id] ?? 0) + 1;
    animationRunRef.current[id] = run;
    setRevealedInfoSections((current) => ({ ...current, [id]: false }));

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealedInfoSections((current) => ({ ...current, [id]: true }));
      return;
    }

    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (animationRunRef.current[id] !== run) return;
      setRevealedInfoSections((current) => ({ ...current, [id]: true }));
    }));
  }, []);

  const handleInfoNavigation = useCallback((href: string) => {
    const id = href.startsWith("#") ? href.slice(1) : "";
    if (["about", "history", "culture"].includes(id)) {
      triggerInfoAnimation(id);
    }
  }, [triggerInfoAnimation]);

  useEffect(() => {
    const sectionIds = ["about", "history", "culture"];
    const visibility = new Map<string, boolean>();
    if (!("IntersectionObserver" in window)) {
      setRevealedInfoSections(Object.fromEntries(sectionIds.map((id) => [id, true])));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).id;
        const wasVisible = visibility.get(id) ?? false;
        if (entry.isIntersecting && !wasVisible) {
          visibility.set(id, true);
          triggerInfoAnimation(id);
        } else if (!entry.isIntersecting && wasVisible) {
          visibility.set(id, false);
          animationRunRef.current[id] = (animationRunRef.current[id] ?? 0) + 1;
          setRevealedInfoSections((current) => ({ ...current, [id]: false }));
        }
      }
    }, { threshold: 0.01, rootMargin: "-8% 0px -8% 0px" });

    for (const id of sectionIds) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }

    return () => observer.disconnect();
  }, [triggerInfoAnimation]);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const place = places[placeIndex];
  const featuredFestival = publishedFestivals.find((festival) => festival.featured) ?? publishedFestivals[0] ?? null;
  const otherFestivals = featuredFestival
    ? publishedFestivals.filter((festival) => festival.id !== featuredFestival.id)
    : [];
  const festivalBackgroundImage = featuredFestival?.image_url || otherFestivals.find((festival) => festival.image_url)?.image_url || null;
  const festivalPageCount = Math.max(1, Math.ceil(otherFestivals.length / festivalCardsPerPage));
  const activeFestivalPage = Math.min(festivalCarouselPage, festivalPageCount - 1);
  const visibleFestivals = otherFestivals.slice(activeFestivalPage * festivalCardsPerPage, (activeFestivalPage + 1) * festivalCardsPerPage);
  const visiblePlaceCount = 5;
  const skipMapResetRef = useRef(false);
  const [selectedMapCategory, setSelectedMapCategory] = useState("");
  const [selectedMapId, setSelectedMapId] = useState("");
  const [myLocationMapSource, setMyLocationMapSource] = useState<string | null>(null);
  const [myLocationMessage, setMyLocationMessage] = useState("");
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const defaultMapSource = `https://www.google.com/maps?q=${encodeURIComponent("Pontevedra, Negros Occidental, Philippines")}&output=embed`;

  const mapCategoryDestinationMap: Record<string, Destination[]> = {
    "Barangay": barangayDestinations,
    "Beaches": beachDestinations,
    "Cafe": cafeDestinations,
    "Heritage": heritageDestinations,
    "Resort": resortDestinations,
    "Tourist Spot": touristDestinations,
  };

  const parseImages = (raw: unknown): string[] => {
    if (Array.isArray(raw)) {
      return raw.filter((item): item is string => typeof item === "string" && item.length > 0);
    }

    if (typeof raw !== "string" || raw.trim().length === 0) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
      }
    } catch {
      // not JSON, treat as a single legacy URL
    }

    return [raw];
  };

  const mapCategoryOptions = selectedMapCategory
    ? mapCategoryDestinationMap[selectedMapCategory] ?? []
    : [];

  const selectedMapDestination = mapCategoryOptions.find(
    (item) => item.id === Number(selectedMapId)
  );

  const selectedMapLabel = selectedMapDestination
    ? `${selectedMapDestination.name} (${selectedMapCategory})`
    : "Pontevedra, Negros Occidental";

  const selectedMapSource = myLocationMapSource || selectedMapDestination?.iframeLink || defaultMapSource;

  const handleShowMyLocation = () => {
    if (!navigator.geolocation) {
      setMyLocationMessage("Your browser does not support location access.");
      return;
    }

    setMyLocationMessage("Requesting your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const coordinates = `${coords.latitude},${coords.longitude}`;
        setMyLocationMapSource(
          `https://www.google.com/maps?q=${encodeURIComponent(coordinates)}&output=embed`
        );
        setMyLocationMessage("Your location is shown on the map.");
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setMyLocationMessage("Location access was denied. Allow location access in your browser to see your position.");
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setMyLocationMessage("Your location is currently unavailable. Please try again.");
        } else {
          setMyLocationMessage("We couldn’t get your location. Please try again.");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const categoryPreviewImageMap: Record<string, string> = {
    "Beaches": beachDestinations[0]?.images[0] ?? "",
    "Resort": resortDestinations[0]?.images[0] ?? "",
    "Barangay": barangayDestinations[0]?.images[0] ?? "",
    "Cafe": cafeDestinations[0]?.images[0] ?? "",
    "Heritage": heritageDestinations[0]?.images[0] ?? "",
    "Tourist Spot": touristDestinations[0]?.images[0] ?? "",
  };

  const newsCategoryColumnMap: Record<string, string> = {
    "Barangay": "barangay_id",
    "Beaches": "beaches_id",
    "Cafe": "cafe_id",
    "Heritage": "heritage_id",
    "Resort": "resort_id",
    "Tourist Spot": "touristspot_id",
  };
  const allDestinationsWithCategory: SelectedDestination[] = [
    ...beachDestinations.map((item) => ({ ...item, category: "Beaches" })),
    ...barangayDestinations.map((item) => ({ ...item, category: "Barangay" })),
    ...resortDestinations.map((item) => ({ ...item, category: "Resort" })),
    ...cafeDestinations.map((item) => ({ ...item, category: "Cafe" })),
    ...heritageDestinations.map((item) => ({ ...item, category: "Heritage" })),
    ...touristDestinations.map((item) => ({ ...item, category: "Tourist Spot" })),
  ];
  const searchResults =
    searchQuery.trim().length > 0
      ? allDestinationsWithCategory
          .filter((item) =>
            item.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
            item.location.toLowerCase().includes(searchQuery.trim().toLowerCase())
          )
          .slice(0, 8)
      : [];

  useEffect(() => {
    const categorySetterMap: [string, (items: Destination[]) => void][] = [
      ["Beaches", setBeachDestinations],
      ["Barangay", setBarangayDestinations],
      ["Resort", setResortDestinations],
      ["Cafe", setCafeDestinations],
      ["Heritage", setHeritageDestinations],
      ["Tourist Spot", setTouristDestinations],
    ];

    async function fetchDestinations() {
      await Promise.all(
        categorySetterMap.map(async ([category, setter]) => {
          const response = await Fetch_to(json_route.admin.retrieve_location, { category });
          console.log(response.data.message);
          if (response.success) {
            const rows = response.data?.message as RawRow[] | undefined;
            if (Array.isArray(rows)) {
              setter(
                rows.map((row) => ({
                  id: row.id as number,
                  name: (row.name as string) ?? "",
                  location: (row.locations as string) ?? "",
                  description: (row.about as string) ?? "",
                  description_fil: (row.about_fil as string) || getDatabaseFieldTranslation(category, row.id as number, "about"),
                  history: (row.history as string) ?? "",
                  history_fil: (row.history_fil as string) || getDatabaseFieldTranslation(category, row.id as number, "history"),
                  images: parseImages(row.image_src),
                  iframeLink: (row.iframe_link as string) ?? "",
                  facebookPage: (row.facebook_page as string) ?? "",
                  gmail: (row.gmail as string) ?? "",
                  transportations: parseTransportations(row.transportations),
                  productsAndServices: readOptionalText(row, ["products_and_services", "products_services", "productsAndServices"]),
                  productsAndServicesFil: readOptionalText(row, ["products_and_services_fil"]),
                  information: readOptionalText(row, ["information", "barangay_information"]),
                  information_fil: readOptionalText(row, ["information_fil"]),
                  accommodationsAndServices: readOptionalText(row, ["accommodations_and_services", "accommodations_services", "facilities", "amenities"]),
                  accommodationsAndServicesFil: readOptionalText(row, ["accommodations_and_services_fil"]),
                }))
              );
            }
          }
        })
      );
    }

    fetchDestinations();
      async function fetchNews() {
      const response = await Fetch_to(json_route.admin.retrieve_news);
      if (response.success) {
        const rows = response.data?.message as RawRow[] | undefined;
        if (Array.isArray(rows)) {
          setNewsItems(
            rows.map((row) => ({
              id: row.id as number,
              title: (row.located_in as string) ?? (row.locations_type as string) ?? "Update",
              text: (row.description as string) ?? "",
              text_fil: (row.description_fil as string) ?? "",
              date: (row.date as string) ?? (row.created_at as string) ?? "",
              locationsType: (row.locations_type as string) ?? "",
              locationId: (() => {
                const fkColumn = newsCategoryColumnMap[(row.locations_type as string) ?? ""];
                return fkColumn ? (row[fkColumn] as number | null) ?? null : null;
              })(),
              image: typeof row.image_src === "string" ? row.image_src : Array.isArray(row.image_src) ? String(row.image_src[0] ?? "") : "",
            }))
          );
        }
      }
    }

    fetchNews();

    async function fetchEvents() {
      const response = await Fetch_to(json_route.admin.retrieve_events);
      if (response.success) {
        const rows = response.data?.message as RawRow[] | undefined;
        if (Array.isArray(rows)) {
          const mapped = rows.map((row) => {
            const locationsType = (row.locations_type as string) ?? "";
            const fkColumn = newsCategoryColumnMap[locationsType];
            const rawDate = (row.date as string) ?? "";
            return {
              id: row.id as number,
              title: (row.located_in as string) ?? locationsType ?? "Event",
              text: (row.description as string) ?? "",
              text_fil: (row.description_fil as string) ?? "",
              image: typeof row.image_src === "string" ? row.image_src : Array.isArray(row.image_src) ? String(row.image_src[0] ?? "") : "",
              date: rawDate
                ? new Date(rawDate).toLocaleDateString("en-US", { month: "short", day: "2-digit" }).toUpperCase()
                : "",
              rawDate,
              locationsType,
              locationId: fkColumn ? (row[fkColumn] as number | null) ?? null : null,
            };
          });

          mapped.sort((a, b) => new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime());

          setUpcomingEvents(mapped);
        }
      }
    }

    fetchEvents();

    async function fetchGallery() {
      const response = await Fetch_to(json_route.admin.retrieve_gallery);
      if (response.success) {
        const rows = response.data?.message as RawRow[] | undefined;
        if (Array.isArray(rows)) {
          setGalleryImages(
            rows.map((row) => ({
              id: row.id as number,
              image_link: row.image_link as string,
            }))
          );
        }
      }
    }

    fetchGallery();

    async function fetchFestivals() {
      const response = await Fetch_to(json_route.public.festivals);
      if (response.success) {
        const rows = response.data?.message as PublishedFestival[] | undefined;
        if (Array.isArray(rows)) {
          setPublishedFestivals(rows
            .filter((festival) => festival.status === "published")
            .sort((first, second) => Number(second.featured) - Number(first.featured)));
        }
      }
    }

    fetchFestivals();

  }, []);

  useEffect(() => {
    if (skipMapResetRef.current) {
      skipMapResetRef.current = false;
      return;
    }
    setSelectedMapId("");
    setMyLocationMapSource(null);
    setMyLocationMessage("");
  }, [selectedMapCategory]);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsHeaderCompact(window.scrollY > 60);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const showPlace = (index: number) => setPlaceIndex(index);
  const prevPlace = () => setPlaceIndex((current) => (current === 0 ? places.length - 1 : current - 1));
  const nextPlace = () => setPlaceIndex((current) => (current === places.length - 1 ? 0 : current + 1));
  const toggleSection = (id: string) => {
    setExpandedSections((current) => ({ ...current, [id]: !current[id] }));
  };
  const updateDestinationCarouselIndex = (id: string, carousel: HTMLDivElement) => {
    const cards = Array.from(carousel.querySelectorAll<HTMLElement>("[data-destination-card]"));
    if (cards.length === 0) return;
    const center = carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
    const activeCard = cards.reduce((closestCard, card) => {
      const cardCenter = card.getBoundingClientRect().left + card.offsetWidth / 2;
      const closestCenter = closestCard.getBoundingClientRect().left + closestCard.offsetWidth / 2;
      return Math.abs(cardCenter - center) < Math.abs(closestCenter - center) ? card : closestCard;
    }, cards[0]);
    const activeIndex = Number(activeCard.dataset.destinationIndex);
    if (!Number.isFinite(activeIndex)) return;
    setDestinationCarouselIndexes((current) => current[id] === activeIndex ? current : { ...current, [id]: activeIndex });
  };
  const moveDestinationCarousel = (id: string, total: number, direction: -1 | 1) => {
    if (total < 2) return;
    setDestinationCarouselIndexes((current) => ({
      ...current,
      [id]: ((current[id] ?? 0) + direction + total) % total,
    }));
  };
  const openDestinationDetails = (item: Destination, category: string) => {
    setSelectedDestination({ ...item, category });
    setActiveImageIndex(0);
  };
  const showPrevImage = () => {
    if (!selectedDestination) return;
    setActiveImageIndex((current) =>
      current === 0 ? selectedDestination.images.length - 1 : current - 1
    );
  };

  const showNextImage = () => {
    if (!selectedDestination) return;
    setActiveImageIndex((current) =>
      current === selectedDestination.images.length - 1 ? 0 : current + 1
    );
  };
  const closeDestinationDetails = () => setSelectedDestination(null);

  useEffect(() => {
    for (const [id, index] of Object.entries(destinationCarouselIndexes)) {
      const carousel = destinationCarouselRefs.current[id];
      const activeCard = carousel?.querySelector<HTMLElement>(`[data-destination-index="${index}"]`);
      if (!carousel || !activeCard) continue;
      const carouselBounds = carousel.getBoundingClientRect();
      const cardBounds = activeCard.getBoundingClientRect();
      const cardCenter = cardBounds.left - carouselBounds.left + carousel.scrollLeft + cardBounds.width / 2;
      const maxScroll = carousel.scrollWidth - carousel.clientWidth;
      const targetScroll = Math.max(0, Math.min(maxScroll, cardCenter - carousel.clientWidth / 2));
      if (Math.abs(carousel.scrollLeft - targetScroll) < 1) continue;
      const token = (destinationCarouselProgrammaticTokensRef.current[id] ?? 0) + 1;
      destinationCarouselProgrammaticTokensRef.current[id] = token;
      const previousScrollBehavior = carousel.style.scrollBehavior;
      carousel.style.scrollBehavior = "auto";
      carousel.scrollLeft = targetScroll;
      carousel.style.scrollBehavior = previousScrollBehavior;
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        if (destinationCarouselProgrammaticTokensRef.current[id] === token) {
          delete destinationCarouselProgrammaticTokensRef.current[id];
        }
      }));
    }
  }, [destinationCarouselIndexes, expandedSections]);

  useEffect(() => {
    if (galleryViewerIndex === null && !selectedDestination) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = modalRef.current;
    const focusable = () => modal?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    window.setTimeout(() => (focusable()?.[0] ?? modal)?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setGalleryViewerIndex(null);
        setSelectedDestination(null);
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items?.length) { event.preventDefault(); modal?.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.setTimeout(() => previousFocus?.focus(), 0);
    };
  }, [galleryViewerIndex, selectedDestination]);
  const isCafeDestination = selectedDestination?.category === "Cafe";
  const isBarangayDestination = selectedDestination?.category === "Barangay";
  const isResortDestination = selectedDestination?.category === "Resort";
  const isBeachDestination = selectedDestination?.category === "Beaches";
  const isResortOrBeachDestination = isResortDestination || isBeachDestination;
  const destinationText = (key: string, value: string | null | undefined, translatedValue?: string | null) => {
    const originalValue = typeof value === "string" && value.trim().length > 0 ? value : "No description available.";
    const safeValue = language === "fil"
      ? translatedValue?.trim() || translateDatabaseContent(originalValue, language) || originalValue
      : originalValue;
    const expanded = expandedDestinationText[key] ?? false;
    const shouldCollapse = safeValue.length > 300;
    const displayValue = shouldCollapse && !expanded ? `${safeValue.slice(0, 300).trimEnd()}…` : safeValue;

    return (
      <>
        <p className="mt-3 whitespace-pre-line text-base leading-7 text-[#555555]">
          {displayValue}
        </p>
        {shouldCollapse ? (
          <button
            type="button"
            className="mt-1 text-sm font-bold text-[#0b6d36] hover:underline"
            onClick={() => setExpandedDestinationText((current) => ({ ...current, [key]: !expanded }))}
          >
            {expanded ? "See less" : "See more"}
          </button>
        ) : null}
      </>
    );
  };
  const destinationSections = [
    {
      id: "beaches",
      eyebrow: "Explore Pontevedra",
      title: "All Beaches",
      category: "Beaches",
      text: "View beach and coastal destinations around Pontevedra, with barangay details and quick map access for trip planning.",
      items: beachDestinations,
    },
    {
      id: "barangay",
      eyebrow: "Local Communities",
      title: "All Barangays",
      category: "Barangay",
      text: "Browse Pontevedra barangays and open map searches for local community routes and nearby destinations.",
      items: barangayDestinations,
    },
    {
      id: "resorts",
      eyebrow: "Where To Stay",
      title: "All Resorts",
      category: "Resort",
      text: "View resort and stay options for visitors planning overnight trips, family breaks, and coastal routes.",
      items: resortDestinations,
    },
    {
      id: "cafe",
      eyebrow: "Food Stops",
      title: "All Cafes",
      category: "Cafe",
      text: "Find cafe and food stop categories for breaks, snacks, and local refreshments during your trip.",
      items: cafeDestinations,
    },
    {
      id: "heritage",
      eyebrow: "Culture And History",
      title: "All Heritage Sites",
      category: "Heritage",
      text: "Explore faith, civic, and cultural heritage stops connected to Pontevedra stories and traditions.",
      items: heritageDestinations,
    },
    {
      id: "tourist",
      eyebrow: "Visitor Guide",
      title: "All Tourist Attractions",
      category: "Tourist Spot",
      text: "See notable places, routes, and local attractions that visitors can include in a Pontevedra itinerary.",
      items: touristDestinations,
    },
  ];

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (searchResults.length > 0) {
      handleSearchResultClick(searchResults[0]);
    }
  };

  const handleSearchResultClick = (item: SelectedDestination) => {
    setSelectedDestination(item);
    setSearchQuery("");
    setIsSearchFocused(false);
    setIsMobileMenuOpen(false);
  };

  const parseTransportations = (raw: unknown): Transportation[] => {
    if (Array.isArray(raw)) {
      return raw.filter(
        (t): t is Transportation =>
          typeof t === "object" && t !== null && "type" in t && "description" in t
      );
    }

    if (typeof raw !== "string" || raw.trim().length === 0) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (t): t is Transportation =>
          typeof t === "object" && t !== null && "type" in t && "description" in t
      );
    } catch {
      return [{ type: "Transportation", description: raw }];
    }
  };

  const normalizeUrl = (url: string): string => {
    const trimmed = url.trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  };

  const handleOpenMapFromModal = () => {
    if (!selectedDestination) return;

    skipMapResetRef.current = true;
    setSelectedMapCategory(selectedDestination.category);
    setSelectedMapId(String(selectedDestination.id));
    closeDestinationDetails();

    window.setTimeout(() => {
      document.querySelector("#stay")?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  return (
    <LanguageLocalizer language={language}>
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-white text-[#2f2f2f]">
      <header className="sticky top-0 z-50 bg-[#006b35] text-white shadow-sm">
        {/* Top nav bar - white, holds the menu, search, and mobile toggle */}
        <div className="px-4 sm:px-6 xl:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 py-2 xl:flex-nowrap xl:gap-5 xl:py-2">
            <a href="#home" className="flex min-w-0 shrink-0 items-center gap-3 text-white" aria-label="Municipality of Pontevedra">
              <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#bb3338] bg-white shadow-sm sm:size-12">
                <Image src="/logo.png" alt="Municipality of Pontevedra seal" fill sizes="48px" className="object-contain p-1" priority />
              </span>
              <span className="relative h-10 w-[calc(100vw-180px)] min-w-[120px] shrink-0 sm:w-[min(17rem,calc(100vw-180px))] xl:w-64">
                <span aria-hidden="true" className="header-brand-state header-brand-state--primary">
                  <span className="text-[10px] font-semibold leading-tight sm:text-xs">Republic of the Philippines</span>
                  <span className="text-lg font-black leading-none tracking-wide sm:text-xl">PONTEVEDRA</span>
                </span>
                <span aria-hidden="true" className="header-brand-state header-brand-state--secondary">
                  <span className="text-[10px] font-black leading-tight tracking-wide sm:text-xs">Tourism</span>
                  <span className="text-[10px] font-black leading-tight tracking-wide sm:text-xs xl:text-sm">SmartHeritage Pontevedra</span>
                </span>
              </span>
            </a>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((currentValue) => !currentValue)}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-white/30 text-white transition hover:bg-white/10 focus-visible:outline-white xl:hidden"
              aria-label="Toggle main navigation"
              aria-expanded={isMobileMenuOpen}
              aria-controls="primary-navigation"
            >
              <span className="flex flex-col gap-1.5">
                <span className="block h-0.5 w-5 rounded bg-current" />
                <span className="block h-0.5 w-5 rounded bg-current" />
                <span className="block h-0.5 w-5 rounded bg-current" />
              </span>
            </button>

            <div
              className={`${
                isMobileMenuOpen ? "flex" : "hidden"
              } fixed inset-x-0 bottom-0 top-[4.25rem] z-[60] min-h-0 w-full min-w-0 flex-col gap-3 overflow-y-auto overscroll-contain bg-[#006b35] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 [scrollbar-width:thin] xl:static xl:order-none xl:flex xl:min-w-0 xl:flex-1 xl:flex-row xl:flex-nowrap xl:items-center xl:justify-end xl:gap-x-2 xl:overflow-visible xl:border-0 xl:bg-transparent xl:px-0 xl:pb-0 xl:pt-0`}
              id="primary-navigation"
            >
              <ul className="mx-auto flex flex-col gap-1 text-[15px] text-white xl:mx-0 xl:flex-none xl:flex-row xl:flex-nowrap xl:items-center xl:justify-center xl:gap-1">
                {menuItems.filter((item) => item.label !== "Where" && item.label !== "Contact Us").map((item) => (
                  <li
                    className="group relative shrink-0"
                    key={item.label}
                  >
                    <a
                      className="flex min-h-11 items-center justify-between gap-2 whitespace-nowrap rounded-md px-3 font-semibold text-white transition hover:bg-white/10 hover:text-white xl:min-h-10 xl:justify-start xl:gap-1.5 xl:px-2"
                      href={item.href}
                      onClick={() => {
                        handleInfoNavigation(item.href);
                        setIsMobileMenuOpen(false);
                      }}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[17px] shrink-0 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {item.label === "Home" && <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-7h6v7" /></>}
                        {item.label === "About Us" && <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>}
                        {item.label === "Explore" && <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2.2 5.1-4.8 2 2-4.8z" /></>}
                        {item.label === "Events" && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" /></>}
                        {item.label === "More" && <path d="m7 10 5 5 5-5" />}
                      </svg>
                      <span className="whitespace-nowrap xl:leading-tight">{item.label}</span>
                    </a>
                    <ul className="grid border-l-4 border-white/30 bg-white/10 py-1 pl-2 xl:invisible xl:absolute xl:left-0 xl:top-full xl:z-[70] xl:w-56 xl:translate-y-1 xl:rounded-lg xl:border-l-0 xl:border-t-0 xl:bg-white xl:pl-0 xl:opacity-0 xl:shadow-xl xl:transition-all xl:group-hover:visible xl:group-hover:translate-y-0 xl:group-hover:opacity-100 xl:group-focus-within:visible xl:group-focus-within:translate-y-0 xl:group-focus-within:opacity-100">
                      {item.label === "More" && <li>
                        <a className="flex min-h-11 items-center gap-3 px-4 py-2 text-sm text-[#173b29] transition hover:bg-[#f2f6f3]" href="#contact" onClick={() => { handleInfoNavigation("#contact"); setIsMobileMenuOpen(false); }}>
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-[#0b6d36]" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>Contact Us
                        </a>
                      </li>}
                      {item.label === "More" && <li><AccessibilityWidget language={language} onLanguageChange={changeLanguage} compact /></li>}
                      {item.links.map(([label, href]) => (
                        <li key={label}>
                          <a
                            className={`flex min-h-11 items-center gap-3 px-4 py-2 text-sm text-[#173b29] transition hover:bg-[#f2f6f3] ${selectedMenuChoice === `${item.label}:${label}` ? "font-semibold underline" : ""}`}
                            href={href}
                            onClick={() => {
                              handleInfoNavigation(href);
                              setSelectedMenuChoice(`${item.label}:${label}`);
                              setIsMobileMenuOpen(false);
                            }}
                          >
                            {item.label === "More" && <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-[#0b6d36]" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{label === "Admin Sign in" ? <><path d="M7 10V7a5 5 0 0 1 10 0v3" /><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M12 14v3" /></> : <><path d="M4 5h16v14H4z" /><path d="M8 9h8M8 13h8M8 17h5" /></>}</svg>}
                            {label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>

              <div className="flex w-full min-w-0 items-center justify-end gap-2 xl:w-52 xl:flex-none">
              <div className="relative min-w-0 flex-1 xl:w-full xl:flex-none">
                <form
                  className="flex h-10 w-full min-w-0 overflow-hidden rounded-full border border-[#d8d8d8] bg-white"
                  onSubmit={handleSearchSubmit}
                >
                  <label className="sr-only" htmlFor="search">
                    Search destinations
                  </label>
                  <input
                    id="search"
                    className="min-w-0 flex-1 px-3 text-sm text-[#222222] outline-none placeholder:text-[#8b8f94]"
                    type="text"
                    placeholder="Search destination..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    onFocus={() => setIsSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setIsSearchFocused(false), 150)}
                  />
                  <button aria-label="Search" className="min-w-12 shrink-0 border-l border-white/40 bg-[#0b6d36] px-3 text-sm font-black text-white transition hover:bg-[#07552a]" type="submit">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto size-5 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-4-4" />
                    </svg>
                  </button>
                </form>

                {isSearchFocused && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-y-auto border border-[#d8d8d8] bg-white shadow-xl">
                    {searchResults.length > 0 ? (
                      searchResults.map((item) => (
                        <button
                          key={`${item.category}-${item.id}`}
                          type="button"
                          onMouseDown={(event) => {
                            event.preventDefault(); // stops the input from blurring before click registers
                            handleSearchResultClick(item);
                          }}
                          className="flex w-full items-center gap-3 border-b border-[#f0f0f0] px-4 py-3 text-left transition last:border-b-0 hover:bg-[#f1f7f3]"
                        >
                          {item.images[0] ? (
                            <FadeImage src={item.images[0]} alt={item.name} className="h-10 w-10 shrink-0 rounded object-cover" />
                          ) : (
                            <span className="h-10 w-10 shrink-0 rounded bg-gradient-to-br from-[#1e4c38] via-[#8fb36d] to-[#d8c371]" />
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-bold text-[#161616]">{item.name}</span>
                            <span className="block truncate text-xs text-[#0b6d36]">{item.category} • {item.location}</span>
                          </span>
                        </button>
                      ))
                    ) : (
                      <p className="px-4 py-3 text-sm text-[#666666]">No matches found.</p>
                    )}
                  </div>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>

        {/* Banner - colored, holds seal, title, tagline, and the live clock. Shrinks on scroll. */}
        <div
          className={`hidden bg-[#0a7137] px-5 text-white transition-all duration-300 lg:px-10 xl:px-20 ${
            "py-2"
          }`}
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <a className="flex items-center gap-4 sm:gap-5" href="#home" aria-label="Municipality of Pontevedra">
              <span
                className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-[#bb3338] bg-white shadow-sm transition-all duration-300 ${
                "size-11 sm:size-12"
                }`}
              >
                <Image
                  src="/logo.png"
                  alt="Municipality of Pontevedra seal"
                  fill
                  sizes="96px"
                  className="object-contain p-1.5"
                  priority
                />
              </span>
              <span className="min-w-0">
                <span
                  className={`inline-block border-b border-white/50 pb-1 font-bold transition-all duration-300 ${
                    "hidden"
                  }`}
                >
                  Republic of the Philippines
                </span>
                <span
                  className={`block font-black leading-none tracking-wide transition-all duration-300 ${
                    "mt-0 text-xl sm:text-2xl"
                  }`}
                >
                  PONTEVEDRA
                </span>
                <span
                  className={`block font-semibold text-[#d8f3df] transition-all duration-300 ${
                    "hidden"
                  }`}
                >
                  City of Gentle People
                </span>
              </span>
            </a>

            <div className="text-left text-sm sm:text-right sm:text-base">
              <p className="font-bold text-[11px] sm:text-xs">
                Philippine Standard Time:
              </p>
              <p
                className={`mt-1 max-w-full break-words text-left text-[11px] font-semibold leading-4 text-[#d8f3df] transition-all duration-300 sm:text-right sm:text-sm sm:leading-normal ${
                  isHeaderCompact ? "text-xs sm:text-sm" : ""
                }`}
              >
                {now
                  ? `${now.toLocaleDateString(undefined, {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "2-digit",
                      timeZone: "Asia/Manila",
                    })}, ${now.toLocaleTimeString("en-PH", { timeZone: "Asia/Manila" })}`
                  : "Loading date | Loading time"}
              </p>
            </div>
          </div>
        </div>
      </header>

      <section id="home" className="relative isolate h-screen min-h-[420px] w-full overflow-hidden bg-black">
        <video
          className="absolute inset-0 h-full w-full object-cover object-center"
          src="/hero-video.mp4"
          autoPlay
          muted
          loop
          playsInline
        />
      </section>

      {infoSections.map(([id, title, text]) => id === "festival" ? (
        <section id={id} key={id} className="relative isolate overflow-hidden bg-[#063c2b] px-4 py-12 pb-24 text-[#fff9e9] sm:px-6 sm:py-14 sm:pb-28 lg:px-8 lg:py-16">
          {festivalBackgroundImage ? <img aria-hidden="true" src={festivalBackgroundImage} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" /> : null}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#063c2b]/85" />
          <div className="relative z-10 mx-auto max-w-[1380px]">
            <header className="mx-auto mb-7 max-w-4xl text-center sm:mb-9">
              <div className="flex items-center justify-center gap-4">
                <span aria-hidden="true" className="h-px w-12 bg-[#d7ac46] sm:w-24" />
                <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-[#fff9e9] sm:text-base">{title}</h2>
                <span aria-hidden="true" className="h-px w-12 bg-[#d7ac46] sm:w-24" />
              </div>
              <p className="mx-auto mt-3 max-w-3xl whitespace-pre-line font-serif text-xl italic leading-tight text-[#fff9e9] sm:text-2xl lg:text-3xl">{translateInfoSection(id, text, language)}</p>
              <div aria-hidden="true" className="mx-auto mt-4 flex w-32 items-center justify-center gap-2 text-[#d7ac46]"><span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#d7ac46]" /><span className="text-xs">◆</span><span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#d7ac46]" /></div>
            </header>
            {featuredFestival ? (
              <>
                <article className="grid overflow-hidden rounded-2xl border-2 border-[#d7ac46] bg-[#063c2b] shadow-2xl lg:min-h-[330px] lg:grid-cols-[.82fr_1.18fr]">
                  <div className="relative z-10 flex flex-col items-start justify-center bg-gradient-to-br from-[#06432e] via-[#063c2b] to-[#063c2b] p-6 sm:p-9 lg:p-12">
                    <p className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f4da84] to-[#d7ac46] px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[#153c2b]"><span aria-hidden="true">✦</span> Featured Festival</p>
                    <h3 className="mt-4 font-serif text-4xl italic leading-[1.03] text-[#fff9e9] sm:text-5xl lg:text-6xl">{featuredFestival.name}</h3>
                    <p className="mt-4 max-w-lg font-serif text-base italic leading-7 text-[#fff9e9]/90 sm:text-lg">{language === "fil" ? featuredFestival.short_description_fil || translateDatabaseContent(featuredFestival.short_description, language) || featuredFestival.short_description : featuredFestival.short_description}</p>
                    <button type="button" onClick={() => openDestinationDetails(festivalAsDestination(featuredFestival), "Festival")} className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-full border border-[#e2b541] px-5 py-2 text-sm font-bold text-[#fff9e9] transition hover:bg-[#d7ac46] hover:text-[#153c2b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4da84]" aria-label={`Explore ${featuredFestival.name}`}>
                      Explore Festival <span aria-hidden="true">→</span>
                    </button>
                  </div>
                  <div className="relative min-h-[230px] overflow-hidden bg-gradient-to-br from-[#123126] via-[#537d58] to-[#d6b86c] sm:min-h-[300px] lg:min-h-[330px]">
                    {featuredFestival.image_url ? <img src={featuredFestival.image_url} alt={`${featuredFestival.name} festival in Pontevedra`} className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.025]" /> : null}
                  </div>
                </article>

                {otherFestivals.length > 0 ? (
                  <div className="mt-7 sm:mt-9">
                    <div className="mb-4 flex items-center justify-center gap-4 sm:mb-5">
                      <span aria-hidden="true" className="h-px w-12 bg-[#d7ac46] sm:w-24" />
                      <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-[#fff9e9] sm:text-base">Other Festivals</h3>
                      <span aria-hidden="true" className="h-px w-12 bg-[#d7ac46] sm:w-24" />
                    </div>
                    <div className="relative px-9 sm:px-11">
                      {festivalPageCount > 1 ? <button type="button" aria-label="Previous festivals" onClick={() => setFestivalCarouselPage((activeFestivalPage - 1 + festivalPageCount) % festivalPageCount)} className="absolute left-0 top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-[#d7ac46] bg-[#063c2b]/90 text-xl text-[#fff9e9] transition hover:bg-[#d7ac46] hover:text-[#153c2b] sm:size-10">‹</button> : null}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {visibleFestivals.map((festival) => (
                          <button key={festival.id} type="button" onClick={() => openDestinationDetails(festivalAsDestination(festival), "Festival")} className="group overflow-hidden rounded-2xl border border-[#e2b541] bg-[#fff8e6] text-left shadow-lg transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4da84]" aria-label={`Explore ${festival.name}`}>
                            <span className="relative block h-32 overflow-hidden bg-gradient-to-br from-[#123126] via-[#537d58] to-[#d6b86c] sm:h-36">
                              {festival.image_url ? <img src={festival.image_url} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : null}
                            </span>
                            <span className="flex min-h-12 items-center justify-center gap-2 px-3 py-2 text-center text-sm font-bold leading-tight text-[#123c2b] sm:min-h-14 sm:text-base"><span aria-hidden="true" className="text-xs text-[#c7972d]">◆</span>{festival.name}</span>
                          </button>
                        ))}
                      </div>
                      {festivalPageCount > 1 ? <button type="button" aria-label="Next festivals" onClick={() => setFestivalCarouselPage((activeFestivalPage + 1) % festivalPageCount)} className="absolute right-0 top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-[#d7ac46] bg-[#063c2b]/90 text-xl text-[#fff9e9] transition hover:bg-[#d7ac46] hover:text-[#153c2b] sm:size-10">›</button> : null}
                    </div>
                    {festivalPageCount > 1 ? <div className="mt-5 flex justify-center gap-2" role="group" aria-label="Festival pages">{Array.from({ length: festivalPageCount }, (_, index) => <button key={index} type="button" onClick={() => setFestivalCarouselPage(index)} aria-label={`Show festival page ${index + 1}`} aria-current={activeFestivalPage === index ? "true" : undefined} className={`size-2.5 rounded-full transition ${activeFestivalPage === index ? "bg-[#e5b943]" : "bg-[#fff9e9]/65 hover:bg-[#fff9e9]"}`} />)}</div> : null}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#d7ac46]/70 bg-[#063c2b]/70 px-6 py-14 text-center shadow-sm">
                <h3 className="font-serif text-2xl italic text-[#fff9e9]">Celebrations are coming soon</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#fff9e9]/80">There are no published festivals to explore right now. Please check back soon.</p>
              </div>
            )}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 z-10 h-16 w-full overflow-hidden sm:h-20">
            <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className="h-full w-full"><path d="M0 28C230 8 390 76 690 69S1170 80 1440 22V90H0Z" fill="#c79a35"/><path d="M0 38C250 18 410 80 700 74S1180 82 1440 34V90H0Z" fill="#06432e"/></svg>
          </div>
        </section>
      ) : id === "about" ? (
        <section id="about" className={heritageStyles.section} key="about">
          <div key={selectedHeritageId} aria-hidden="true" className={heritageStyles.backgroundLayer} style={{ backgroundImage: `url("${heritageSectionImages[selectedHeritageId]}")` }} />
          <div aria-hidden="true" className={heritageStyles.backgroundOverlay} />
          <header className={heritageStyles.heading}>
            <p className={heritageStyles.eyebrow}><span />DISCOVER PONTEVEDRA<span /></p>
            <h2>Explore Our Heritage</h2>
            <p className={heritageStyles.subtitle}>A municipality rich in history, culture, and timeless beauty.</p>
            <div className={heritageStyles.flourish} aria-hidden="true"><span />&#9670;<span /></div>
          </header>
          <div className={heritageStyles.cardGrid}>
            {infoSections.filter(([cardId]) => ["about", "history", "culture"].includes(cardId)).map(([cardId, , cardText]) => {
              const cardImage = heritageSectionImages[cardId];
              const cardAlt = cardId === "about" ? "Municipality of Pontevedra building" : cardId === "history" ? "Pontevedra Municipal Hall" : "Pontevedra festival and community culture";
              const cultureContent = cardId === "culture" ? getCultureSectionContent(language) : null;
              const cultureAdditionalText = cultureContent ? ["Introduction", cultureContent.introduction, cultureContent.topicsHeading, ...cultureContent.topics.flatMap((topic, index) => [`${index + 1}. ${topic.title}`, topic.text]), cultureContent.closingHeading, cultureContent.closing].join("\n\n") : "";
              const translatedText = translateInfoSection(cardId, cardText, language);
              const displayText = cardId === "culture" ? `${translatedText}\n\n${cultureAdditionalText}` : translatedText;
              const previewLength = 180;
              const labels: Record<string, string> = { about: "ABOUT", history: "HISTORY", culture: "CULTURE & LIFESTYLE" };
              const headings: Record<string, string> = { about: "Pontevedra", history: "History", culture: "Culture" };
              return <HeritageCard key={cardId} id={cardId} image={cardImage} imageAlt={cardAlt} label={labels[cardId]} heading={headings[cardId]} text={displayText} previewLength={previewLength} revealed={revealedInfoSections[cardId] ?? false} selected={selectedHeritageId === cardId} onSelect={() => selectHeritageBackground(cardId)} onSeeMore={() => setOpenHeritageModal(cardId as "about" | "history" | "culture")} />;
            })}
          </div>
          {openHeritageModal ? (() => {
            const modalContent = infoSections.find(([sectionId]) => sectionId === openHeritageModal);
            const modalTitle = openHeritageModal === "about" ? "About Pontevedra" : openHeritageModal === "history" ? "History of Pontevedra" : "Culture & Lifestyle";
            const modalText = modalContent ? translateInfoSection(openHeritageModal, modalContent[2], language) : "";
            const cultureContent = openHeritageModal === "culture" ? getCultureSectionContent(language) : null;
            const cultureAdditionalText = cultureContent ? ["Introduction", cultureContent.introduction, cultureContent.topicsHeading, ...cultureContent.topics.flatMap((topic, index) => [`${index + 1}. ${topic.title}`, topic.text]), cultureContent.closingHeading, cultureContent.closing].join("\n\n") : "";
            const fullText = openHeritageModal === "culture" ? `${modalText}\n\n${cultureAdditionalText}` : modalText;
            return createPortal((
              <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-3 sm:p-6" onClick={() => setOpenHeritageModal(null)}>
                <section role="dialog" aria-modal="true" aria-labelledby="heritage-modal-title" className="relative max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 text-[#263b2f] shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
                  <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#e2ece5] pb-4">
                    <h3 id="heritage-modal-title" className="text-2xl font-bold text-[#17432d] sm:text-3xl">{modalTitle}</h3>
                    <button type="button" autoFocus onClick={() => setOpenHeritageModal(null)} aria-label="Close dialog" className="grid size-10 shrink-0 place-items-center rounded-full text-2xl text-[#17432d] transition hover:bg-[#eaf4ed] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0b6d36]">×</button>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-7 sm:text-base sm:leading-8">{fullText}</p>
                  {openHeritageModal === "about" ? (
                    <div id="about-officials" className="mt-6 w-full overflow-hidden rounded-lg border border-[#d9e9de]">
                      <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
                        <caption className="sr-only">Municipal officials of Pontevedra</caption>
                        <colgroup><col className="w-[62%]" /><col className="w-[38%]" /></colgroup>
                        <thead className="bg-[#eaf4ed] text-[#17432d]"><tr><th scope="col" className="px-3 py-2.5">Position</th><th scope="col" className="px-3 py-2.5">Name</th></tr></thead>
                        <tbody>{municipalOfficials.map(([position, name], index) => <tr key={`${name}-${index}`} className="border-t border-[#e2ece5]"><td className="break-words px-3 py-2">{position}</td><td className="break-words px-3 py-2">{name}</td></tr>)}</tbody>
                      </table>
                    </div>
                  ) : null}
                </section>
              </div>
            ), document.body);
          })() : null}
          <div className={heritageStyles.wave} aria-hidden="true"><svg viewBox="0 0 1440 112" preserveAspectRatio="none"><path className={heritageStyles.waveGold} d="M0 77C220 50 390 112 650 99S1070 47 1440 78v34H0Z"/><path className={heritageStyles.waveGreen} d="M0 89C220 69 390 112 650 106S1070 66 1440 90v22H0Z"/></svg></div>
        </section>
      ) : id === "history" || id === "culture" ? null : (
        id === "about" || id === "history" || id === "culture" ? (
          <section id={id} className="info-editorial-section px-5 py-16 text-[#F5F1E6] sm:px-8 sm:py-20 lg:px-16 lg:py-28" key={id}>
            {(() => {
              const image = id === "about"
                ? "/pontevedra-welcome-banner.png"
                : id === "history"
                  ? "/images/pontevedra-municipal-hall.jpg"
                  : "/images/pontevedra-culture-lifestyle.jpg";
              const imageAlt = id === "about"
                ? "Municipality of Pontevedra building"
                : id === "history"
                  ? "Pontevedra Municipal Hall"
                  : "Pontevedra festival and community culture";
              const isTextExpanded = expandedInfoSections[id] ?? false;
              const isRevealed = revealedInfoSections[id] ?? false;
              const previewLength = id === "about" ? 260 : id === "history" ? 420 : 72;
              const cultureContent = id === "culture" ? getCultureSectionContent(language) : null;
              const cultureAdditionalText = cultureContent
                ? [
                    "Introduction",
                    cultureContent.introduction,
                    cultureContent.topicsHeading,
                    ...cultureContent.topics.flatMap((topic, index) => [`${index + 1}. ${topic.title}`, topic.text]),
                    cultureContent.closingHeading,
                    cultureContent.closing,
                  ].join("\n\n")
                : "";
              const translatedSectionText = translateInfoSection(id, text, language);
              const displayText = id === "culture"
                ? `${translatedSectionText}\n\n${cultureAdditionalText}`
                : translatedSectionText;
              const hasMoreText = displayText.length > previewLength;

              return (
                <div className="info-editorial-grid mx-auto grid w-full max-w-[1320px] items-center gap-10 md:gap-12 lg:grid-cols-[.92fr_1.08fr] lg:gap-24">
                  <div className="info-editorial-image min-w-0">
                    <div className="info-arch-frame relative mx-auto h-[min(112vw,470px)] w-full max-w-[420px] overflow-hidden bg-[#086747] sm:h-[540px] lg:h-[min(74vh,720px)] lg:max-w-[490px]">
                      <img src={image} alt={imageAlt} className={`h-full w-full object-cover transition-[scale,opacity] duration-[1800ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transform-none motion-reduce:transition-none ${isRevealed ? "scale-100 opacity-100" : "scale-[1.12] opacity-0"}`} />
                    </div>
                  </div>
                  <div className="info-editorial-copy min-w-0">
                    <div className={`transition-[translate,opacity] duration-[1600ms] delay-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${isRevealed ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"}`}>
                    <p className="mb-3 text-[10px] font-medium uppercase tracking-[.24em] text-[#F5F1E6]/75 sm:text-xs">
                      {id === "about" ? "NEGROS OCCIDENTAL · PHILIPPINES" : id === "history" ? "HISTORY OF PONTEVEDRA" : "PONTEVEDRA CULTURE"}
                    </p>
                    <h2 className="info-curved-heading">
                      <svg viewBox="0 0 640 190" role="img" aria-label={id === "about" ? "Pontevedra" : id === "history" ? "History" : "Culture and Lifestyle"}>
                        <defs><path id={`heading-arc-${id}`} d="M 38 160 Q 320 -48 602 160" /></defs>
                        <text><textPath href={`#heading-arc-${id}`} startOffset="50%" textAnchor="middle">{id === "about" ? "PONTEVEDRA" : id === "history" ? "HISTORY" : "CULTURE & LIFESTYLE"}</textPath></text>
                      </svg>
                    </h2>
                    <p id={`${id}-description`} className="info-editorial-description mt-5 whitespace-pre-line text-base leading-7 sm:mt-7 sm:text-lg sm:leading-8">
                      {isTextExpanded || !hasMoreText ? displayText : `${displayText.slice(0, previewLength).trimEnd()}…`}
                    </p>
                    {id === "about" && isTextExpanded ? (
                      <div id="about-officials" className="mt-6 w-full min-w-0 overflow-hidden rounded-lg border border-[#d9e9de]">
                        <table className="w-full table-fixed border-collapse text-left text-xs text-[#263b2f] sm:text-sm">
                          <caption className="sr-only">Municipal officials of Pontevedra</caption>
                          <colgroup>
                            <col className="w-[62%]" />
                            <col className="w-[38%]" />
                          </colgroup>
                          <thead className="bg-[#eaf4ed] text-[#17432d]">
                            <tr>
                              <th scope="col" className="px-3 py-2.5 font-bold sm:px-4">Position</th>
                              <th scope="col" className="px-3 py-2.5 font-bold sm:px-4">Name</th>
                            </tr>
                          </thead>
                          <tbody>
                            {municipalOfficials.map(([position, name], index) => (
                              <tr key={`${name}-${index}`} className="border-t border-[#e2ece5]">
                                <td className="break-words px-3 py-2 sm:px-4">{position}</td>
                                <td className="break-words px-3 py-2 sm:px-4">{name}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                    {hasMoreText ? (
                      <button
                        type="button"
                        onClick={() => setExpandedInfoSections((current) => ({ ...current, [id]: !current[id] }))}
                        className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#F5F1E6] underline decoration-[#F5F1E6]/40 underline-offset-4 transition-colors hover:decoration-[#F5F1E6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F1E6]"
                        aria-expanded={isTextExpanded}
                        aria-controls={`${id}-description`}
                      >
                        {isTextExpanded ? "See Less" : "See More"}
                      </button>
                    ) : null}
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>
        ) : (
          <section id={id} className="border-b border-[#e8e8e8] px-5 py-16 text-center lg:px-20" key={id}>
            <div className="mx-auto max-w-4xl">
              <h2 className="text-3xl font-black uppercase text-[#0b6d36]">{title}</h2>
              <p className="mt-4 whitespace-pre-line text-lg leading-8 text-[#666666]">{translateInfoSection(id, text, language)}</p>
            </div>
          </section>
        )
      ))}

      <section id="explore" className={`relative isolate flex min-h-[calc(100svh-7rem)] overflow-hidden bg-[#10281d] px-5 py-14 text-white sm:px-8 lg:min-h-[min(820px,calc(100svh-7rem))] lg:items-center lg:px-16 ${heritageStyles.categoryShowcase}`}>
        {categoryPreviewImageMap[place.category] ? (
          <img key={place.category} src={categoryPreviewImageMap[place.category]} alt="" className="absolute inset-0 -z-30 h-full w-full object-cover transition-opacity duration-700" />
        ) : (
          <div className={`absolute inset-0 -z-30 bg-gradient-to-br ${place.fallback}`} />
        )}
        <div className="absolute inset-0 -z-20 bg-gradient-to-r from-[#032319]/90 via-[#06432e]/65 to-[#063c2b]/30" />
        <div className="absolute inset-0 -z-10 bg-[#00634f]/10" />

        <div className="relative z-10 mx-auto grid w-full max-w-[1500px] items-center gap-8 pb-16 lg:grid-cols-[.82fr_1.18fr] lg:gap-10 lg:pb-16">
          <div key={place.title} className="max-w-2xl animate-[ponte-fade_.55s_ease-out] lg:pl-2">
            <p className="mb-4 flex items-center gap-3 text-xs font-bold uppercase tracking-[.32em] text-white">
              <span aria-hidden="true" className="h-px w-10 bg-[#e2b541] sm:w-14" />
              Discover Pontevedra
              <span aria-hidden="true" className="h-px w-10 bg-[#e2b541] sm:w-14" />
            </p>
            <h1 className="max-w-xl font-serif text-5xl font-medium italic leading-[.98] tracking-tight text-[#fffdf6] capitalize sm:text-6xl lg:text-7xl xl:text-8xl">{place.title.toLowerCase()}</h1>
            <p className="mt-6 max-w-lg font-serif text-lg italic leading-7 text-white/95 sm:text-xl sm:leading-8">{place.desc}</p>
            <a className="mt-8 inline-flex min-h-14 items-center gap-3 rounded-full border-2 border-[#f2d471] bg-[#06432e]/35 px-7 py-3.5 text-base font-bold text-white shadow-[0_0_24px_rgba(242,212,113,.18)] transition hover:bg-[#d7ac46] hover:text-[#153c2b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" href={place.href}>
              See More <span aria-hidden="true">→</span>
            </a>
          </div>

          <div className="relative grid min-w-0 grid-cols-3 items-center gap-2 sm:gap-4 lg:gap-5 lg:pt-2">
            {[-1, 0, 1].map((offset) => {
              const index = (placeIndex + offset + places.length) % places.length;
              const item = places[index];
              const image = categoryPreviewImageMap[item.category];
              const active = offset === 0;
              return (
                <button
                  key={offset}
                  type="button"
                  aria-label={`Show ${item.title}`}
                  aria-current={active ? "true" : undefined}
                  onClick={() => showPlace(index)}
                  className={`group relative min-h-0 min-w-0 overflow-hidden rounded-[1.6rem] shadow-2xl transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${active ? "h-[min(54vh,450px)] min-h-[300px] border-[3px] border-[#f2d471] shadow-[0_0_30px_rgba(242,212,113,.38)] sm:min-h-[350px]" : "h-[min(48vh,390px)] min-h-[250px] border-2 border-white/50 opacity-90 hover:opacity-100 sm:min-h-[300px]"} w-full`}
                >
                  {image ? <img key={item.title} src={image} alt={item.title} className="absolute inset-0 h-full w-full animate-[ponte-fade_.65s_ease-out] object-cover transition duration-700 group-hover:scale-105" /> : <span key={item.title} className={`absolute inset-0 animate-[ponte-fade_.65s_ease-out] bg-gradient-to-br ${item.fallback}`} />}
                  <span className="absolute inset-0 bg-gradient-to-t from-[#032a20]/95 via-[#063c2b]/20 to-transparent" />
                  <span aria-hidden="true" className="absolute bottom-[4.7rem] left-1/2 -translate-x-1/2 text-3xl text-[#f2d471] drop-shadow-md">{item.category === "Beaches" ? "☀" : item.category === "Resort" ? "▰" : item.category === "Cafe" ? "♨" : item.category === "Heritage" ? "◇" : item.category === "Barangay" ? "⌂" : "⌖"}</span>
                  <span className={`absolute bottom-0 left-0 right-0 p-3 text-center text-[11px] font-black tracking-wide sm:p-5 sm:text-sm lg:text-base ${active ? "opacity-100" : "opacity-85"}`}>{item.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#f2d471] bg-[#063c2b]/45 px-3 py-2 backdrop-blur-sm">
          <button aria-label="Previous destination" className="grid size-11 place-items-center rounded-full border-2 border-[#f2d471] bg-[#06432e]/85 text-xl font-bold text-white transition hover:bg-[#d7ac46] hover:text-[#153c2b]" type="button" onClick={prevPlace}>←</button>
          <div className="flex items-center gap-2.5 px-1" role="group" aria-label="Destination slides">{places.map((item, index) => <button key={item.category} type="button" onClick={() => showPlace(index)} aria-label={`Show ${item.title}`} aria-current={placeIndex === index ? "true" : undefined} className={`size-2.5 rounded-full transition ${placeIndex === index ? "scale-110 bg-[#f2c94c]" : "bg-white/75 hover:bg-white"}`} />)}</div>
          <button aria-label="Next destination" className="grid size-11 place-items-center rounded-full border-2 border-[#f2d471] bg-[#06432e]/85 text-xl font-bold text-white transition hover:bg-[#d7ac46] hover:text-[#153c2b]" type="button" onClick={nextPlace}>→</button>
        </div>
      </section>


      {destinationSections.map((section) => {
        const isExpanded = expandedSections[section.id];
        const activeDestinationIndex = Math.min(destinationCarouselIndexes[section.id] ?? 0, Math.max(section.items.length - 1, 0));
        const windowStart = isExpanded ? 0 : Math.min(Math.max(0, activeDestinationIndex - Math.floor(visiblePlaceCount / 2)), Math.max(section.items.length - visiblePlaceCount, 0));
        const visibleItems = isExpanded ? section.items : section.items.slice(windowStart, windowStart + visiblePlaceCount);
        const hiddenCount = section.items.length - visiblePlaceCount;

        return (
          <section
            id={section.id}
            className={`${heritageStyles.destinationShowcase} px-5 py-16 sm:px-8 sm:py-20 lg:px-12`}
            key={section.id}
          >
            <div className="relative z-10 mx-auto w-full max-w-[1380px]">
              <header className="mb-5 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-[#fffdf5]"><span aria-hidden="true" className="h-px w-8 bg-[#dccb91]" />{section.eyebrow}<span aria-hidden="true" className="h-px w-8 bg-[#dccb91]" /></p>
                  <h2 className="mt-3 font-serif text-4xl font-medium italic tracking-tight text-white sm:text-5xl lg:text-6xl">{section.title}</h2>
                  <p className="mt-3 max-w-3xl font-serif text-base italic leading-7 text-[#fffdf5]/90 sm:text-lg sm:leading-8">{section.text}</p>
                </div>
              </header>

              {visibleItems.length > 0 ? (
                <>
                  <div
                    className={heritageStyles.destinationTrack}
                    ref={(element) => { destinationCarouselRefs.current[section.id] = element; }}
                    onScroll={(event) => {
                      if (!destinationCarouselProgrammaticTokensRef.current[section.id]) {
                        updateDestinationCarouselIndex(section.id, event.currentTarget);
                      }
                    }}
                    role="region"
                    aria-label={`${section.title} destinations`}
                    tabIndex={0}
                  >
                    {visibleItems.map((item, index) => {
                      const destinationIndex = windowStart + index;
                      const isActive = destinationIndex === activeDestinationIndex;
                      const description = language === "fil" ? item.description_fil || translateDatabaseContent(item.description, language) || item.description : item.description;
                      return (
                        <article
                          className={`${heritageStyles.destinationCard} ${index % 2 === 1 ? heritageStyles.destinationCardLower : ""} ${isActive ? heritageStyles.destinationCardActive : ""}`}
                          data-destination-card
                          data-destination-index={destinationIndex}
                          key={`${item.id}-${item.name}`}
                          aria-current={isActive ? "true" : undefined}
                        >
                          {item.images[0] ? (
                            <img src={item.images[0]} alt={item.name} loading="lazy" className={heritageStyles.destinationImage} />
                          ) : (
                            <span aria-hidden="true" className={heritageStyles.destinationFallback} />
                          )}
                          <span aria-hidden="true" className={heritageStyles.destinationOverlay} />
                          <span aria-hidden="true" className={`${heritageStyles.destinationDiamond} ${heritageStyles.destinationDiamondTop}`} />
                          <span aria-hidden="true" className={`${heritageStyles.destinationDiamond} ${heritageStyles.destinationDiamondRight}`} />
                          <span aria-hidden="true" className={`${heritageStyles.destinationDiamond} ${heritageStyles.destinationDiamondBottom}`} />
                          <span aria-hidden="true" className={`${heritageStyles.destinationDiamond} ${heritageStyles.destinationDiamondLeft}`} />
                          <div className={heritageStyles.destinationCardContent}>
                            <h3 className={heritageStyles.destinationName}>{item.name}</h3>
                            <p className={heritageStyles.destinationDescription}>{description || "Discover this destination in Pontevedra."}</p>
                            <button
                              type="button"
                              className={heritageStyles.destinationDiscoverButton}
                              onClick={() => openDestinationDetails(item, section.category)}
                              aria-label={`Discover more about ${item.name}`}
                            >
                              Discover More
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  {section.items.length > 1 ? (
                    <div className={heritageStyles.destinationControls}>
                      <button type="button" aria-label={`Previous ${section.title} destination`} className={heritageStyles.destinationArrow} onClick={() => moveDestinationCarousel(section.id, section.items.length, -1)}>‹</button>
                      <span className={heritageStyles.destinationCounter} aria-live="polite">{activeDestinationIndex + 1} / {section.items.length}</span>
                      <button type="button" aria-label={`Next ${section.title} destination`} className={heritageStyles.destinationArrow} onClick={() => moveDestinationCarousel(section.id, section.items.length, 1)}>›</button>
                    </div>
                  ) : null}
                </>
              ) : (
                <div className={heritageStyles.destinationEmptyState}>No destinations are available in this category right now.</div>
              )}

              {hiddenCount > 0 ? (
                <div className="mt-5 flex justify-center sm:mt-7">
                  <button
                    className={heritageStyles.destinationMoreButton}
                    type="button"
                    onClick={() => toggleSection(section.id)}
                  >
                    {isExpanded ? "Show Less" : `See More (${hiddenCount})`}
                  </button>
                </div>
              ) : null}
            </div>
          </section>
        );
      })}

      <section id="stay" className="bg-[#f7f7f7] px-5 py-20 lg:px-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.18em] text-[#0b6d36]">Map Access</p>
              <h2 className="mt-2 text-4xl font-black text-[#0b6d36]">Location Map</h2>
              <p className="mt-3 max-w-2xl text-base leading-7 text-[#666666]">
                Choose a resource from the dropdown to view its location on the map.
              </p>
            </div>
            <div className="flex w-full flex-col gap-4 md:max-w-sm">
              <label className="flex flex-col gap-2 text-sm font-black uppercase tracking-wide text-[#123126]">
                Location Type
                <select
                  value={selectedMapCategory}
                  onChange={(event) => setSelectedMapCategory(event.target.value)}
                  className="h-12 w-full border border-[#d8d8d8] bg-white px-4 text-sm font-bold normal-case tracking-normal text-[#222222] outline-none transition focus:border-[#0b6d36] focus:ring-2 focus:ring-[#d8f3df]"
                >
                  <option value="">Select Locations</option>
                  {Object.keys(mapCategoryDestinationMap).map((category) => (
                    <option value={category} key={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-2 text-sm font-black uppercase tracking-wide text-[#123126]">
                {selectedMapCategory || "Name"}
                <select
                  value={selectedMapId}
                  onChange={(event) => {
                    setSelectedMapId(event.target.value);
                    setMyLocationMapSource(null);
                    setMyLocationMessage("");
                  }}
                  disabled={mapCategoryOptions.length === 0}
                  className="h-12 w-full border border-[#d8d8d8] bg-white px-4 text-sm font-bold normal-case tracking-normal text-[#222222] outline-none transition focus:border-[#0b6d36] focus:ring-2 focus:ring-[#d8f3df] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>
                    {mapCategoryOptions.length === 0 ? "No records found" : `Select a ${selectedMapCategory}`}
                  </option>
                  {mapCategoryOptions.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleShowMyLocation}
                className="h-12 w-full bg-[#0b6d36] px-4 text-sm font-black text-white transition hover:bg-[#07552a]"
              >
                My Location
              </button>
              {myLocationMessage ? (
                <p role="status" aria-live="polite" className="text-sm leading-6 text-[#555555]">
                  {myLocationMessage}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mb-4 border-l-8 border-[#0b6d36] bg-white px-5 py-4 shadow-sm">
            <p className="text-sm font-black uppercase tracking-[0.16em] text-[#0b6d36]">{selectedMapLabel}</p>
            {selectedMapDestination ? (
              <p className="mt-1 text-base font-semibold text-[#555555]">{selectedMapDestination.location}</p>
            ) : null}
          </div>

          <iframe
            title={`${selectedMapLabel} location map`}
            src={selectedMapSource}
            width="100%"
            height="450"
            className="border-0 shadow-lg"
            loading="lazy"
            allowFullScreen
          />
        </div>
      </section>

      <section id="events" className="grid gap-12 px-5 py-20 lg:grid-cols-2 lg:gap-10 lg:px-20">
        <div className="min-w-0">
          <div className="mb-7 border-b border-[#0b6d36]/15 pb-4">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#0b6d36]">Pontevedra Updates</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-[#123126] sm:text-4xl">Latest News</h2>
          </div>
          <div className="space-y-3">
            {newsItems.length > 0 ? (
              newsItems.map((news) => {
                const location = allDestinationsWithCategory.find((item) => item.category === news.locationsType && item.id === news.locationId);
                const thumbnail = news.image || location?.images[0] || "";
                const date = news.date ? new Date(news.date) : null;
                const displayDate = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
                return (
                  <article className="group flex min-h-[116px] items-center gap-3 rounded-2xl border border-[#e2ece5] bg-white p-3 shadow-[0_6px_18px_rgba(18,49,38,0.07)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(18,49,38,0.12)] sm:gap-4" key={news.id}>
                    {thumbnail ? (
                      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl sm:h-24 sm:w-28">
                        <img src={thumbnail} alt={news.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                      </div>
                    ) : (
                      <div aria-hidden="true" className="grid h-20 w-24 shrink-0 place-items-center rounded-xl bg-[#eaf4ed] text-2xl font-black text-[#0b6d36] sm:h-24 sm:w-28">P</div>
                    )}
                    <div className="min-w-0 flex-1 py-1">
                      {displayDate ? <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0b6d36]">{displayDate}</p> : null}
                      <h3 className="mt-1 line-clamp-2 text-base font-extrabold leading-snug text-[#123126] sm:text-lg">{news.title}</h3>
                      {news.text ? <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#5f6d65] sm:text-sm">{language === "fil" ? news.text_fil || translateDatabaseContent(news.text, language) || news.text : news.text}</p> : null}
                    </div>
                    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-[#d9e9de] text-lg leading-none text-[#0b6d36] transition group-hover:border-[#0b6d36] group-hover:bg-[#0b6d36] group-hover:text-white">›</span>
                  </article>
                );
              })
            ) : (
              <p className="text-base text-[#666666]">No news posted yet.</p>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <div className="mb-7 border-b border-[#0b6d36]/15 pb-4">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#0b6d36]">Mark Your Calendar</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-[#123126] sm:text-4xl">Upcoming Events</h2>
          </div>
          <div className="space-y-5">
            {upcomingEvents.length > 0 ? (
              upcomingEvents.map((event) => {
                const location = allDestinationsWithCategory.find((item) => item.category === event.locationsType && item.id === event.locationId);
                const thumbnail = event.image || location?.images[0] || "";
                return (
                  <article className="group overflow-hidden rounded-2xl border border-[#e2ece5] bg-white shadow-[0_6px_18px_rgba(18,49,38,0.07)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(18,49,38,0.12)]" key={event.id}>
                    <div className="flex min-h-[140px] items-stretch">
                      <div className="flex w-[4.5rem] shrink-0 flex-col items-center justify-center bg-[#0b6d36] px-2 text-center text-white sm:w-[4.75rem]">
                        <span className="text-2xl font-black leading-none">{event.date.split(" ")[1] ?? ""}</span>
                        <span className="mt-1 text-[10px] font-bold uppercase tracking-widest">{event.date.split(" ")[0] ?? "Date"}</span>
                      </div>
                      <div className="flex min-w-0 flex-1 items-center gap-3 p-3 sm:gap-4 sm:p-4">
                        {thumbnail ? (
                          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl sm:h-24 sm:w-24">
                            <img src={thumbnail} alt={event.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                          </div>
                        ) : (
                          <div aria-hidden="true" className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-[#eaf4ed] sm:h-24 sm:w-24">
                            <span className="text-2xl font-black text-[#0b6d36]">{event.title.slice(0, 1)}</span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-[#123126] sm:text-lg">{event.title}</h3>
                          <p className="mt-1 line-clamp-1 text-[10px] font-bold uppercase tracking-wide text-[#0b6d36] sm:text-xs">{location?.location || event.locationsType || "Pontevedra"}</p>
                          {event.text ? <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#5f6d65] sm:text-sm">{language === "fil" ? event.text_fil || translateDatabaseContent(event.text, language) || event.text : event.text}</p> : null}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <p className="text-base text-[#666666]">No upcoming events yet.</p>
            )}
          </div>
        </div>
      </section>

      <section id="gallery" className="bg-[#f7f7f7] px-5 py-20 lg:px-20">
        <h2 className="mb-10 text-center text-4xl font-black text-[#0b6d36]">EXPERIENCE PONTEVEDRA</h2>
        <div className="mx-auto grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {galleryImages.length > 0 ? (
            galleryImages.map((image, index) => (
              <button
                type="button"
                className="h-64 overflow-hidden shadow-sm"
                key={image.id}
                onClick={() => setGalleryViewerIndex(index)}
                aria-label={`View gallery image ${index + 1} enlarged`}
              >
                <img src={image.image_link} alt={`Pontevedra gallery ${index + 1}`} className="h-full w-full object-cover transition-transform duration-300 hover:scale-105" />
              </button>
            ))
          ) : (
            <p className="col-span-full text-center text-base text-[#666666]">No gallery images uploaded yet.</p>
          )}
        </div>
      </section>

      {galleryViewerIndex !== null && galleryImages[galleryViewerIndex] ? (
        <div
          ref={modalRef}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Pontevedra photo gallery"
          tabIndex={-1}
          onClick={() => setGalleryViewerIndex(null)}
        >
          <div className="relative flex h-full w-full max-w-6xl items-center justify-center" onClick={(event) => event.stopPropagation()}>
            <img
              src={galleryImages[galleryViewerIndex].image_link}
              alt={`Pontevedra gallery image ${galleryViewerIndex + 1}`}
              className="max-h-full max-w-full object-contain"
            />
            <button
              type="button"
              onClick={() => setGalleryViewerIndex(null)}
              aria-label="Close enlarged image"
              className="absolute right-0 top-0 grid size-11 place-items-center rounded-full bg-black/60 text-2xl font-bold text-white hover:bg-black/80"
            >
              ×
            </button>
            {galleryImages.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setGalleryViewerIndex((galleryViewerIndex - 1 + galleryImages.length) % galleryImages.length)}
                  aria-label="Previous gallery image"
                  className="absolute left-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-2xl font-bold text-white hover:bg-black/80"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryViewerIndex((galleryViewerIndex + 1) % galleryImages.length)}
                  aria-label="Next gallery image"
                  className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-2xl font-bold text-white hover:bg-black/80"
                >
                  ›
                </button>
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-white">
                  {galleryViewerIndex + 1} / {galleryImages.length}
                </span>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      <section id="contact" className="px-5 py-20 text-center lg:px-20">
        <h2 className="text-4xl font-black text-[#0b6d36]">CONTACT US</h2>
        <p className="mt-6 text-lg">Municipality of Pontevedra, Negros Occidental</p>
        <p className="mt-2 text-lg">Email: info@pontevedra.gov.ph</p>
        <p className="mt-2 text-lg">Phone: +63 912 345 6789</p>
      </section>

      {selectedDestination && (
        <div ref={modalRef} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-5 py-8" role="dialog" aria-modal="true" aria-labelledby="destination-title" tabIndex={-1}>
          <div className="max-h-full w-full max-w-6xl overflow-y-auto bg-white shadow-2xl">
              {selectedDestination.images.length > 0 ? (
                <>
                  <div className="relative h-[60vh] min-h-72 max-h-[680px] w-full overflow-hidden bg-[#111111]">
                    <FadeImage
                      src={selectedDestination.images[activeImageIndex] ?? selectedDestination.images[0]}
                      alt={selectedDestination.name}
                      className="h-full w-full object-contain"
                    />

                    {selectedDestination.images.length > 1 ? (
                      <>
                        <button
                          type="button"
                          onClick={showPrevImage}
                          aria-label="Previous image"
                          className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-xl font-black text-white transition hover:bg-black/70"
                        >
                          &lt;
                        </button>
                        <button
                          type="button"
                          onClick={showNextImage}
                          aria-label="Next image"
                          className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-xl font-black text-white transition hover:bg-black/70"
                        >
                          &gt;
                        </button>
                        <span className="absolute bottom-3 right-3 rounded-full bg-black/50 px-3 py-1 text-xs font-bold text-white">
                          {activeImageIndex + 1} / {selectedDestination.images.length}
                        </span>
                      </>
                    ) : null}
                  </div>

                  {selectedDestination.images.length > 1 ? (
                    <div className="flex gap-2 overflow-x-auto bg-[#f7f7f7] px-4 py-3">
                      {selectedDestination.images.map((src, index) => (
                        <button
                          key={src + index}
                          type="button"
                          onClick={() => setActiveImageIndex(index)}
                          className={`h-16 w-20 shrink-0 overflow-hidden rounded border-2 transition ${
                            index === activeImageIndex
                              ? "border-[#0b6d36]"
                              : "border-transparent opacity-70 hover:opacity-100"
                          }`}
                        >
                          <FadeImage src={src} alt={`${selectedDestination.name} photo ${index + 1}`} className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="h-56 bg-gradient-to-br from-[#1e4c38] via-[#8fb36d] to-[#d8c371]" />
              )}

              <div className="p-6 sm:p-8">
              <div className="sticky top-0 z-20 -mx-6 flex flex-col gap-4 bg-white/95 px-6 py-3 backdrop-blur sm:flex-row sm:items-start sm:justify-between sm:-mx-8 sm:px-8">
                <div>
                  <p className="text-sm font-black uppercase tracking-[0.16em] text-[#0b6d36]">
                    {selectedDestination.category}
                  </p>
                  <h2 id="destination-title" className="mt-3 text-3xl font-black text-[#161616] sm:text-4xl">
                    {selectedDestination.name}
                  </h2>
                  <p className="mt-2 text-lg font-semibold text-[#0b6d36]">{selectedDestination.location}</p>
                </div>
                <button
                  className="inline-flex h-11 items-center justify-center border border-[#d3d8d5] px-5 text-sm font-black text-[#333333] transition hover:bg-[#f2f6f3]"
                  type="button"
                  onClick={closeDestinationDetails}
                >
                  Close
                </button>
              </div>

              <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
                <div className="grid content-start gap-6">
                  <section>
                    <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#123126]">Description</h3>
                  {destinationText(`description-${selectedDestination.id}`, selectedDestination.description || "Information not available.", selectedDestination.description_fil)}
                  </section>
                  {selectedDestination.history ? (
                    <section>
                      <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#123126]">History</h3>
                      {destinationText(`history-${selectedDestination.id}`, selectedDestination.history, selectedDestination.history_fil)}
                    </section>
                  ) : null}

                  {isCafeDestination && selectedDestination.productsAndServices ? (
                    <section>
                      <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#123126]">Products and Services</h3>
                      {destinationText(`products-${selectedDestination.id}`, selectedDestination.productsAndServices, selectedDestination.productsAndServicesFil)}
                    </section>
                  ) : null}
                  {isBarangayDestination && selectedDestination.information ? (
                    <section>
                      <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#123126]">Information</h3>
                      {destinationText(`information-${selectedDestination.id}`, selectedDestination.information, selectedDestination.information_fil)}
                    </section>
                  ) : null}
                  {isResortOrBeachDestination && selectedDestination.accommodationsAndServices ? (
                    <section>
                      <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#123126]">Accommodations and Services</h3>
                      {destinationText(`accommodations-${selectedDestination.id}`, selectedDestination.accommodationsAndServices, selectedDestination.accommodationsAndServicesFil)}
                    </section>
                  ) : null}
                </div>

                <div className="border border-[#e2e8e4] bg-[#f7f7f7] p-5">
                  <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#123126]">Visitor Details</h3>
                  <dl className="mt-4 space-y-4 text-sm">
                    <div>
                      <dt className="font-black text-[#0b6d36]">Location</dt>
                      <dd className="mt-1 text-[#555555]">{selectedDestination.location || "N/A"}</dd>
                    </div>
                    <div>
                      <dt className="font-black text-[#0b6d36]">Category</dt>
                      <dd className="mt-1 text-[#555555]">{selectedDestination.category}</dd>
                    </div>
                    {selectedDestination.facebookPage ? (
                      <div>
                        <dt className="font-black text-[#0b6d36]">Facebook Page</dt>
                        <dd className="mt-1 break-words text-[#555555]">
                          {selectedDestination.facebookPage ? (
                            <a
                              href={normalizeUrl(selectedDestination.facebookPage)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#0b6d36] underline-offset-2 hover:underline"
                            >
                              {selectedDestination.facebookPage}
                            </a>
                          ) : (
                            "N/A"
                          )}
                        </dd>
                      </div>
                    ) : null}
                    {selectedDestination.gmail ? (
                      <div>
                        <dt className="font-black text-[#0b6d36]">Contact Email</dt>
                        <dd className="mt-1 break-words">
                          <a href={`mailto:${selectedDestination.gmail}`} className="text-[#0b6d36] underline-offset-2 hover:underline">
                            {selectedDestination.gmail}
                          </a>
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  {selectedDestination.transportations.length > 0 ? (
                    <div className="mt-5">
                      <h4 className="text-sm font-black uppercase tracking-[0.16em] text-[#123126]">Getting There</h4>
                      <div className="mt-3 space-y-3">
                        {selectedDestination.transportations.map((t, index) => (
                          <div key={`${t.type}-${index}`} className="border border-[#e2e8e4] bg-white p-3">
                            <span className="inline-flex rounded bg-[#0b6d36]/10 px-2 py-0.5 text-xs font-black uppercase text-[#0b6d36]">
                              {t.type}
                            </span>
                            <p className="mt-2 text-sm leading-6 text-[#555555]">{language === "fil" ? t.description_fil || translateDatabaseContent(t.description, language) || t.description : t.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleOpenMapFromModal}
                    className="mt-6 inline-flex h-11 w-full items-center justify-center bg-[#0b6d36] px-5 text-sm font-black text-white transition hover:bg-[#07552a]"
                  >
                    Open Map
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer
        id="footer"
        className="relative isolate overflow-hidden bg-[#07351f] text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 z-[-1] h-2/3 w-1/2"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(190, 151, 46, .42) 1px, transparent 1.5px)",
            backgroundSize: "20px 20px",
            maskImage: "linear-gradient(45deg, black, transparent 78%)",
          }}
        />
        <div className="pointer-events-none absolute bottom-0 right-0 z-[-1] hidden h-72 w-[min(35vw,30rem)] opacity-35 md:block">
          <Image
            src="/pontevedra-welcome-banner.png"
            alt="Pontevedra Municipal Hall"
            fill
            sizes="(min-width: 768px) 35vw, 0px"
            className="object-cover object-bottom"
          />
        </div>
        <div className="border-b border-white/10 bg-[#07552a] px-5 py-12 lg:px-20">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#cfead8]">Official Tourism Portal</p>
              <h2 className="mt-2 text-3xl font-black sm:text-4xl">Plan Your Trip To Pontevedra</h2>
              <p className="mt-3 max-w-2xl text-base leading-7 text-[#e4f3e9]">
                Explore destinations, events, places to stay, and local travel information in one place.
              </p>
            </div>
            <a
              className="inline-flex h-13 items-center justify-center bg-white px-8 text-base font-black text-[#07552a] transition hover:bg-[#edf7f0]"
              href="#explore"
            >
              Start Exploring
            </a>
          </div>
        </div>

        <div className="px-5 py-12 lg:px-20">
          <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-2 lg:grid-cols-[1.35fr_.8fr_.9fr_1fr]">
            <div>
              <a className="flex items-center gap-4" href="#home" aria-label="Municipality of Pontevedra footer home">
                <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-[#bb3338] bg-white">
                  <Image
                    src="/logo.png"
                    alt="Municipality of Pontevedra seal"
                    width={56}
                    height={56}
                    className="object-contain p-1"
                  />
                </span>
                <span>
                  <span className="block text-2xl font-black leading-none text-white">PONTEVEDRA</span>
                  <span className="mt-2 block text-sm text-[#cfead8]">City of Gentle People</span>
                </span>
              </a>
              <p className="mt-5 max-w-sm text-sm leading-7 text-[#cfead8]">
                Municipality of Pontevedra, Negros Occidental, Republic of the Philippines.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {footerSocialLinks.map((item) => (
                  <a
                    className="grid size-11 shrink-0 place-items-center rounded-full border border-[#3b7852] bg-[#0b442b] text-[#cfead8] transition duration-200 ease-out hover:scale-105 hover:border-[#8dc99c] hover:bg-[#17663c] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8dbb5]"
                    href={item.href}
                    key={item.label}
                    aria-label={item.label}
                    target={item.icon === "phone" || item.icon === "email" ? undefined : "_blank"}
                    rel={item.icon === "phone" || item.icon === "email" ? undefined : "noopener noreferrer"}
                  >
                    <FooterSocialIcon name={item.icon} />
                  </a>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-black uppercase tracking-[0.16em] text-white">Quick Links</h3>
              <ul className="mt-5 space-y-3 text-sm text-[#cfead8]">
                {footerLinks.map(([label, href]) => (
                  <li key={label}>
                    <a className="transition hover:text-white" href={href} onClick={() => handleInfoNavigation(href)}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-black uppercase tracking-[0.16em] text-white">Visitor Guide</h3>
              <ul className="mt-5 space-y-3 text-sm text-[#cfead8]">
                {visitorLinks.map(([label, href]) => (
                  <li key={label}>
                    <a className="transition hover:text-white" href={href} onClick={() => handleInfoNavigation(href)}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-black uppercase tracking-[0.16em] text-white">Contact</h3>
              <div className="mt-5 space-y-4 text-sm leading-6 text-[#cfead8]">
                <p>Municipal Tourism Office</p>
                <p>Pontevedra, Negros Occidental, Philippines</p>
                <p>
                  <a className="transition hover:text-white" href="mailto:cherrymaesermonia848@gmail.com">
                    cherrymaesermonia848@gmail.com
                  </a>
                </p>
                <p>
                  <a className="transition hover:text-white" href="tel:+639499386697">
                    0949 938 6697
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 px-5 py-5 text-sm text-[#cfead8] lg:px-20">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>Copyright 2026 Municipality of Pontevedra. All Rights Reserved.</p>
            <p>Republic of the Philippines</p>
          </div>
        </div>
      </footer>
    </main>
    </LanguageLocalizer>
  );
}
