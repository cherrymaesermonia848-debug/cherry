"use client";

import { FormEvent, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import json_route from "@/config/json_route.json";
import { SideBar } from "@/components/admin";
import { Fetch_to, Fetch_toFile } from "@/utilities";

type LatestNewsRecord = {
  id: number;
  locationType: string;
  locationId: number | null;
  locationName: string;
  description: string;
  descriptionFil: string;
  image: string;
};

type UpcomingEventRecord = {
  id: number;
  locationType: string;
  locationId: number | null;
  locationName: string;
  date: string;
  description: string;
  descriptionFil: string;
  image: string;
};

type LocationOption = {
  id: number;
  name: string;
};

const locationTypes = [
  "Barangay",
  "Beaches",
  "Cafe",
  "Heritage",
  "Resort",
  "Tourist Spot",
];

const locationIdColumns: Record<string, string> = {
  Barangay: "barangay_id",
  Beaches: "beaches_id",
  Cafe: "cafe_id",
  Heritage: "heritage_id",
  Resort: "resort_id",
  "Tourist Spot": "touristspot_id",
};

const readLocationId = (row: Record<string, unknown>) => {
  const value = row[locationIdColumns[String(row.locations_type)] ?? ""];
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

export default function EventsPage() {
  const router = useRouter();
  const [latestNews, setLatestNews] = useState<LatestNewsRecord[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingEventRecord[]>([]);

  const [newsLocationType, setNewsLocationType] = useState("");
  const [newsLocationOptions, setNewsLocationOptions] = useState<LocationOption[]>([]);
  const [newsLocationId, setNewsLocationId] = useState<string>("");
  const [newsDescription, setNewsDescription] = useState("");
  const [newsDescriptionFil, setNewsDescriptionFil] = useState("");
  const [isPostingNews, setIsPostingNews] = useState(false);
  const [deletingNewsId, setDeletingNewsId] = useState<number | null>(null);
  const [editingNews, setEditingNews] = useState<LatestNewsRecord | null>(null);
  const [viewingNews, setViewingNews] = useState<LatestNewsRecord | null>(null);
  const [pendingNewsDelete, setPendingNewsDelete] = useState<LatestNewsRecord | null>(null);
  const [newsEditLocationType, setNewsEditLocationType] = useState("");
  const [newsEditLocationOptions, setNewsEditLocationOptions] = useState<LocationOption[]>([]);
  const [newsEditLocationId, setNewsEditLocationId] = useState("");
  const [newsEditDescription, setNewsEditDescription] = useState("");
  const [newsEditDescriptionFil, setNewsEditDescriptionFil] = useState("");
  const [isSavingNews, setIsSavingNews] = useState(false);

  const [eventLocationType, setEventLocationType] = useState("");
  const [eventLocationOptions, setEventLocationOptions] = useState<LocationOption[]>([]);
  const [eventLocationId, setEventLocationId] = useState<string>("");
  const [eventDate, setEventDate] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventDescriptionFil, setEventDescriptionFil] = useState("");
  const [eventImage, setEventImage] = useState<File | null>(null);
  const [isPostingEvent, setIsPostingEvent] = useState(false);
  const [deletingEventId, setDeletingEventId] = useState<number | null>(null);
  const [editingEvent, setEditingEvent] = useState<UpcomingEventRecord | null>(null);
  const [viewingEvent, setViewingEvent] = useState<UpcomingEventRecord | null>(null);
  const [pendingEventDelete, setPendingEventDelete] = useState<UpcomingEventRecord | null>(null);
  const [eventEditLocationType, setEventEditLocationType] = useState("");
  const [eventEditLocationOptions, setEventEditLocationOptions] = useState<LocationOption[]>([]);
  const [eventEditLocationId, setEventEditLocationId] = useState("");
  const [eventEditDate, setEventEditDate] = useState("");
  const [eventEditDescription, setEventEditDescription] = useState("");
  const [eventEditDescriptionFil, setEventEditDescriptionFil] = useState("");
  const [eventEditImage, setEventEditImage] = useState<File | null>(null);
  const [isSavingEvent, setIsSavingEvent] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ message: string; isError: boolean } | null>(null);

  const [disabled_button, setDisabled_button] = useState(false);

  useEffect(() => {
    async function Verify() {
      const response = await Fetch_to(json_route.jwt.verify);
      if (!response.success) return router.push("/auth/sign-in");
    }
    Verify();
    async function RetrieveNews() {

      const response = await Fetch_to(json_route.admin.retrieve_news);
      
      if (response.success) {
        const rows = response.data.message;
        setLatestNews(
          Array.isArray(rows)
            ? rows.map((row) => ({
                id: row.id,
                locationType: row.locations_type,
                locationId: readLocationId(row),
                locationName: row.located_in,
                description: row.description,
                descriptionFil: row.description_fil ?? "",
                image: typeof row.image_src === "string" ? row.image_src : Array.isArray(row.image_src) ? row.image_src[0] ?? "" : "",
              }))
            : []
        );
      }
    }
    RetrieveNews();
    async function RetrieveEvents() {

      const response = await Fetch_to(json_route.admin.retrieve_events);
      
      if (response.success) {
        const rows = response.data.message;
        setUpcomingEvents(
          Array.isArray(rows)
            ? rows.map((row) => ({
                id: row.id,
                locationType: row.locations_type,
                locationId: readLocationId(row),
                locationName: row.located_in,
                description: row.description,
                descriptionFil: row.description_fil ?? "",
                image: typeof row.image_src === "string" ? row.image_src : Array.isArray(row.image_src) ? row.image_src[0] ?? "" : "",
                date: row.date
              }))
            : []
        );
      }
    }
    RetrieveEvents();
  }, []);

  // Fetch names for the news location dropdown whenever the type changes
  useEffect(() => {
    async function fetchNewsLocations() {
      setNewsLocationId("");

      if (!newsLocationType) {
        setNewsLocationOptions([]);
        return;
      }

      const response = await Fetch_to(json_route.admin.retrieve_location, { category: newsLocationType });
      if (response.success) {
        const rows = response.data?.message as LocationOption[] | undefined;
        setNewsLocationOptions(Array.isArray(rows) ? rows : []);
      }
    }
    fetchNewsLocations();
  }, [newsLocationType]);

  useEffect(() => {
    async function fetchEventLocations() {
      setEventLocationId("");

      if (!eventLocationType) {
        setEventLocationOptions([]);
        return;
      }

      const response = await Fetch_to(json_route.admin.retrieve_location, { category: eventLocationType });
      if (response.success) {
        const rows = response.data?.message as LocationOption[] | undefined;
        setEventLocationOptions(Array.isArray(rows) ? rows : []);
      }
    }
    fetchEventLocations();
  }, [eventLocationType]);

  useEffect(() => {
    if (!editingNews || !newsEditLocationType) {
      setNewsEditLocationOptions([]);
      return;
    }
    async function fetchEditLocations() {
      const response = await Fetch_to(json_route.admin.retrieve_location, { category: newsEditLocationType });
      const rows = response.success ? response.data?.message as LocationOption[] | undefined : undefined;
      setNewsEditLocationOptions(Array.isArray(rows) ? rows : []);
    }
    fetchEditLocations();
  }, [editingNews, newsEditLocationType]);

  useEffect(() => {
    if (!editingEvent || !eventEditLocationType) {
      setEventEditLocationOptions([]);
      return;
    }
    async function fetchEditLocations() {
      const response = await Fetch_to(json_route.admin.retrieve_location, { category: eventEditLocationType });
      const rows = response.success ? response.data?.message as LocationOption[] | undefined : undefined;
      setEventEditLocationOptions(Array.isArray(rows) ? rows : []);
    }
    fetchEditLocations();
  }, [editingEvent, eventEditLocationType]);

  const addLatestNews = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const selectedLocation = newsLocationOptions.find(
      (option) => option.id === Number(newsLocationId)
    );

    if (!selectedLocation) return;

    setIsPostingNews(true);

    setDisabled_button(true);

    try {
      const response = await Fetch_to(json_route.admin.news, {
        locations_type: newsLocationType,
        selected_location_id: selectedLocation.id,
        description: newsDescription,
        description_fil: newsDescriptionFil,
      });

      if (!response.success) {
        console.error("Post news failed: ", response.message);
        return;
      }

      setLatestNews((currentNews) => [
        {
          id: response.data.message.id,
          locationType: newsLocationType,
          locationId: selectedLocation.id,
          locationName: selectedLocation.name,
          description: newsDescription,
          descriptionFil: newsDescriptionFil,
          image: "",
        },
        ...currentNews,
      ]);

      setNewsDescription("");
      setNewsDescriptionFil("");
      setNewsLocationId("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsPostingNews(false);
      setDisabled_button(false);
    }
  };

  const addUpcomingEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const selectedLocation = eventLocationOptions.find(
      (option) => option.id === Number(eventLocationId)
    );

    if (!selectedLocation) return;

    setIsPostingEvent(true);

    setDisabled_button(true);

    try {
      const eventFields = {
        locations_type: eventLocationType,
        selected_location_id: selectedLocation.id,
        description: eventDescription,
        description_fil: eventDescriptionFil,
        date: eventDate,
      };
      const response = eventImage
        ? await Fetch_toFile(json_route.admin.events, eventImage, eventFields)
        : await Fetch_to(json_route.admin.events, eventFields);

      if (!response.success) {
        console.error("Post event failed: ", response.message);
        return;
      }
      setUpcomingEvents((currentEvents) => [
        {
          id: response.data.message.id,
          locationType: eventLocationType,
          locationId: selectedLocation.id,
          locationName: selectedLocation.name,
          date: eventDate,
          description: eventDescription,
          descriptionFil: eventDescriptionFil,
          image: typeof response.data.message.image_src === "string" ? response.data.message.image_src : "",
        },
        ...currentEvents,
      ]);

      setEventDate("");
      setEventDescription("");
      setEventDescriptionFil("");
      setEventImage(null);
      setEventLocationId("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsPostingEvent(false);
      setDisabled_button(false);
    }
};

  const openNewsEditor = (news: LatestNewsRecord) => {
    setActionFeedback(null);
    setEditingNews(news);
    setNewsEditLocationType(news.locationType);
    setNewsEditLocationId(news.locationId === null ? "" : String(news.locationId));
    setNewsEditDescription(news.description);
    setNewsEditDescriptionFil(news.descriptionFil);
  };

  const saveNewsEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingNews) return;
    const selectedLocation = newsEditLocationOptions.find((option) => option.id === Number(newsEditLocationId));
    if (!selectedLocation) return;

    setIsSavingNews(true);
    setActionFeedback(null);
    try {
      const response = await Fetch_to(json_route.admin.news, {
        id: editingNews.id,
        locations_type: newsEditLocationType,
        selected_location_id: selectedLocation.id,
        description: newsEditDescription,
        description_fil: newsEditDescriptionFil,
      });
      if (!response.success) {
        setActionFeedback({ message: response.message ?? "Unable to update the news record.", isError: true });
        return;
      }
      setLatestNews((current) => current.map((item) => item.id === editingNews.id
        ? { ...item, locationType: newsEditLocationType, locationId: selectedLocation.id, locationName: selectedLocation.name, description: newsEditDescription, descriptionFil: newsEditDescriptionFil }
        : item));
      setEditingNews(null);
      setActionFeedback({ message: "Latest news updated successfully.", isError: false });
    } catch {
      setActionFeedback({ message: "Unable to update the news record. Please try again.", isError: true });
    } finally {
      setIsSavingNews(false);
    }
  };

  const openEventEditor = (event: UpcomingEventRecord) => {
    setActionFeedback(null);
    setEditingEvent(event);
    setEventEditLocationType(event.locationType);
    setEventEditLocationId(event.locationId === null ? "" : String(event.locationId));
    setEventEditDate(String(event.date).slice(0, 10));
    setEventEditDescription(event.description);
    setEventEditDescriptionFil(event.descriptionFil);
    setEventEditImage(null);
  };

  const saveEventEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingEvent) return;
    const selectedLocation = eventEditLocationOptions.find((option) => option.id === Number(eventEditLocationId));
    if (!selectedLocation) return;

    setIsSavingEvent(true);
    setActionFeedback(null);
    try {
      const fields = {
        id: editingEvent.id,
        locations_type: eventEditLocationType,
        selected_location_id: selectedLocation.id,
        date: eventEditDate,
        description: eventEditDescription,
        description_fil: eventEditDescriptionFil,
      };
      const response = eventEditImage
        ? await Fetch_toFile(json_route.admin.events, eventEditImage, fields)
        : await Fetch_to(json_route.admin.events, fields);
      if (!response.success) {
        setActionFeedback({ message: response.message ?? "Unable to update the event.", isError: true });
        return;
      }
      const saved = response.data.message;
      setUpcomingEvents((current) => current.map((item) => item.id === editingEvent.id
        ? {
            ...item,
            locationType: eventEditLocationType,
            locationId: selectedLocation.id,
            locationName: selectedLocation.name,
            date: eventEditDate,
            description: eventEditDescription,
            descriptionFil: eventEditDescriptionFil,
            image: typeof saved.image_src === "string" ? saved.image_src : item.image,
          }
        : item));
      setEditingEvent(null);
      setEventEditImage(null);
      setActionFeedback({ message: "Upcoming event updated successfully.", isError: false });
    } catch {
      setActionFeedback({ message: "Unable to update the event. Please try again.", isError: true });
    } finally {
      setIsSavingEvent(false);
    }
  };

  const removeLatestNews = async (id: number) => {
    setDeletingNewsId(id);
    setDisabled_button(true);
    try {
      const response = await Fetch_to(json_route.admin.delete_news, { id });

      if (!response.success) {
        setActionFeedback({ message: response.message ?? "Unable to delete the news record.", isError: true });
        return;
      }
      
      setLatestNews((currentNews) => currentNews.filter((news) => news.id !== id));
      setPendingNewsDelete(null);
      setActionFeedback({ message: "Latest news deleted.", isError: false });
    } catch (err) {
      console.error(err);
      setActionFeedback({ message: "Unable to delete the news record. Please try again.", isError: true });
    } finally {
      setDeletingNewsId(null);
      setDisabled_button(false);
    }
  };

  const removeUpcomingEvent = async(id: number) => {
    setDeletingEventId(id);
    setDisabled_button(true);
    try {
      const response = await Fetch_to(json_route.admin.delete_events, { id });

      if (!response.success) {
        setActionFeedback({ message: response.message ?? "Unable to delete the event.", isError: true });
        return;
      }
      setUpcomingEvents((currentNews) => currentNews.filter((news) => news.id !== id));
      setPendingEventDelete(null);
      setActionFeedback({ message: "Upcoming event deleted.", isError: false });
    } catch (err) {
      console.error(err);
      setActionFeedback({ message: "Unable to delete the event. Please try again.", isError: true });
    } finally {
      setDeletingEventId(null);
      setDisabled_button(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950 lg:pl-72">
      <SideBar />

      <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="border-b border-zinc-200 pb-5">
          <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Admin</p>
          <h1 className="mt-1 text-3xl font-semibold text-zinc-950">Events</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600">
            Create UI drafts for latest news and upcoming events before connecting backend services.
          </p>
        </div>

        {actionFeedback ? (
          <div role={actionFeedback.isError ? "alert" : "status"} className={actionFeedback.isError ? "rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" : "rounded-md border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800"}>
            {actionFeedback.message}
          </div>
        ) : null}

        {viewingNews ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/50 px-4 py-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewingNews(null); }}>
            <section role="dialog" aria-modal="true" aria-labelledby="news-view-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-zinc-200 p-5 sm:p-6">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Latest News</p><h2 id="news-view-title" className="mt-1 text-xl font-semibold text-zinc-950">{viewingNews.locationName}</h2><p className="mt-1 text-sm text-zinc-500">{viewingNews.locationType} Â· ID #{viewingNews.id}</p></div>
                <button type="button" onClick={() => setViewingNews(null)} className="h-9 shrink-0 rounded-md border border-zinc-300 px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">Close</button>
              </div>
              {viewingNews.image ? <img src={viewingNews.image} alt={viewingNews.locationName + " news"} className="max-h-80 w-full bg-zinc-100 object-cover" /> : null}
              <div className="p-5 sm:p-6"><h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Description</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-zinc-800">{viewingNews.description}</p></div>
            </section>
          </div>
        ) : null}

        {viewingEvent ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/50 px-4 py-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewingEvent(null); }}>
            <section role="dialog" aria-modal="true" aria-labelledby="event-view-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-2xl">
              {viewingEvent.image ? <img src={viewingEvent.image} alt={viewingEvent.locationName + " event"} className="max-h-80 w-full bg-zinc-100 object-cover" /> : null}
              <div className="grid gap-4 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Upcoming Event</p><h2 id="event-view-title" className="mt-1 text-xl font-semibold text-zinc-950">{viewingEvent.locationName}</h2><p className="mt-1 text-sm text-zinc-500">{viewingEvent.locationType} Â· ID #{viewingEvent.id}</p></div><button type="button" onClick={() => setViewingEvent(null)} className="h-9 shrink-0 rounded-md border border-zinc-300 px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">Close</button></div>
                <div><h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Date</h3><p className="mt-1 text-sm text-zinc-800">{viewingEvent.date}</p></div>
                <div><h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Description</h3><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-7 text-zinc-800">{viewingEvent.description}</p></div>
              </div>
            </section>
          </div>
        ) : null}

        {editingNews ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/50 px-4 py-6">
            <form onSubmit={saveNewsEdit} className="grid max-h-[90vh] w-full max-w-2xl gap-4 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-3"><div><h2 className="text-lg font-semibold text-zinc-950">Edit Latest News</h2><p className="text-sm text-zinc-500">Update the selected news record.</p></div><button type="button" onClick={() => setEditingNews(null)} className="h-9 rounded-md border border-zinc-300 px-3 text-sm font-semibold text-zinc-700">Close</button></div>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Location Type<select required value={newsEditLocationType} onChange={(event) => { setNewsEditLocationType(event.target.value); setNewsEditLocationId(""); }} className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"><option value="">Select a location type</option>{locationTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Located in<select required value={newsEditLocationId} onChange={(event) => setNewsEditLocationId(event.target.value)} disabled={!newsEditLocationOptions.length} className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:opacity-50"><option value="">Select a location</option>{newsEditLocationOptions.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Description<textarea required value={newsEditDescription} onChange={(event) => setNewsEditDescription(event.target.value)} className="min-h-40 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Paglalarawan sa Tagalog<textarea value={newsEditDescriptionFil} onChange={(event) => setNewsEditDescriptionFil(event.target.value)} className="min-h-40 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
              {actionFeedback?.isError ? <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{actionFeedback.message}</p> : null}
              <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:justify-end"><button type="button" onClick={() => setEditingNews(null)} className="h-10 rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700">Cancel</button><button type="submit" disabled={isSavingNews} className="h-10 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">{isSavingNews ? "Savingâ€¦" : "Save Changes"}</button></div>
            </form>
          </div>
        ) : null}

        {editingEvent ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/50 px-4 py-6">
            <form onSubmit={saveEventEdit} className="grid max-h-[90vh] w-full max-w-2xl gap-4 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-3"><div><h2 className="text-lg font-semibold text-zinc-950">Edit Upcoming Event</h2><p className="text-sm text-zinc-500">Update the selected event record.</p></div><button type="button" onClick={() => setEditingEvent(null)} className="h-9 rounded-md border border-zinc-300 px-3 text-sm font-semibold text-zinc-700">Close</button></div>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Location Type<select required value={eventEditLocationType} onChange={(event) => { setEventEditLocationType(event.target.value); setEventEditLocationId(""); }} className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"><option value="">Select a location type</option>{locationTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Located in<select required value={eventEditLocationId} onChange={(event) => setEventEditLocationId(event.target.value)} disabled={!eventEditLocationOptions.length} className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:opacity-50"><option value="">Select a location</option>{eventEditLocationOptions.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Date<input required type="date" value={eventEditDate} onChange={(event) => setEventEditDate(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3 text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Description<textarea required value={eventEditDescription} onChange={(event) => setEventEditDescription(event.target.value)} className="min-h-36 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Paglalarawan sa Tagalog<textarea value={eventEditDescriptionFil} onChange={(event) => setEventEditDescriptionFil(event.target.value)} className="min-h-36 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
              {editingEvent.image ? <div><p className="mb-2 text-sm font-medium text-zinc-700">Current Image</p><img src={editingEvent.image} alt="Current event" className="max-h-48 rounded-lg object-cover" /></div> : null}
              <label className="grid gap-2 text-sm font-medium text-zinc-700">Replace Image (optional)<input type="file" accept="image/*" onChange={(event) => setEventEditImage(event.target.files?.[0] ?? null)} className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-teal-50 file:px-4 file:py-2 file:font-semibold file:text-teal-800 hover:file:bg-teal-100" />{eventEditImage ? <span className="text-xs text-zinc-500">Selected: {eventEditImage.name}</span> : null}</label>
              {actionFeedback?.isError ? <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{actionFeedback.message}</p> : null}
              <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:justify-end"><button type="button" onClick={() => setEditingEvent(null)} className="h-10 rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700">Cancel</button><button type="submit" disabled={isSavingEvent} className="h-10 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">{isSavingEvent ? "Savingâ€¦" : "Save Changes"}</button></div>
            </form>
          </div>
        ) : null}

        {pendingNewsDelete || pendingEventDelete ? (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-zinc-950/50 px-4 py-6" role="presentation">
            <section role="alertdialog" aria-modal="true" aria-labelledby="events-delete-title" className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl">
              <h2 id="events-delete-title" className="text-lg font-semibold text-zinc-950">Delete {pendingNewsDelete ? "news" : "event"} record?</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600">This permanently deletes the record for <span className="font-semibold text-zinc-950">{pendingNewsDelete?.locationName ?? pendingEventDelete?.locationName}</span>.</p>
              {actionFeedback?.isError ? <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{actionFeedback.message}</p> : null}
              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={() => { setPendingNewsDelete(null); setPendingEventDelete(null); }} className="h-10 rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700">Cancel</button><button type="button" onClick={() => pendingNewsDelete ? void removeLatestNews(pendingNewsDelete.id) : pendingEventDelete ? void removeUpcomingEvent(pendingEventDelete.id) : undefined} disabled={disabled_button} className="h-10 rounded-md bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{deletingNewsId || deletingEventId ? "Deletingâ€¦" : "Confirm Delete"}</button></div>
            </section>
          </div>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-2">
          <form onSubmit={addLatestNews} className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="border-b border-zinc-200 pb-4">
              <h2 className="text-lg font-semibold text-zinc-950">Post Latest News</h2>
              <p className="mt-1 text-sm text-zinc-500">Select where the news belongs and add a description.</p>
            </div>

            <div className="mt-4 grid gap-4">
              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Location Type
                <select
                  value={newsLocationType}
                  onChange={(event) => setNewsLocationType(event.target.value)}
                  className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                >
                  <option value="">Select Locations</option>
                  {locationTypes.map((locationType) => (
                    <option key={locationType} value={locationType}>
                      {locationType}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                {newsLocationType}
                <select
                  required
                  value={newsLocationId}
                  onChange={(event) => setNewsLocationId(event.target.value)}
                  disabled={newsLocationOptions.length === 0}
                  className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>
                    {newsLocationOptions.length === 0 ? "No records found" : "Select a " + newsLocationType}
                  </option>
                  {newsLocationOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Description
                <textarea
                  required
                  value={newsDescription}
                  onChange={(event) => setNewsDescription(event.target.value)}
                  className="min-h-32 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="Write the latest news description."
                />
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Paglalarawan sa Tagalog
                <textarea value={newsDescriptionFil} onChange={(event) => setNewsDescriptionFil(event.target.value)} className="min-h-32 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" placeholder="Ilagay ang salin sa Tagalog." />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Event Image
                <span className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-3 py-4 text-center transition hover:border-teal-600 hover:bg-teal-50">
                  <span className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Upload Image</span>
                  <span className="max-w-full break-words text-xs font-normal text-zinc-600">{eventImage?.name ?? "Choose an image from your device (optional)"}</span>
                  <input type="file" accept="image/*" onChange={(event) => setEventImage(event.target.files?.[0] ?? null)} className="sr-only" />
                </span>
                {eventImage ? <button type="button" onClick={() => setEventImage(null)} className="self-start text-xs font-semibold text-red-600 hover:text-red-700">Remove image</button> : null}
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={disabled_button}
                  className="h-11 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2"
                >
                  {isPostingNews ? "Posting..." : "Post Latest News"}
                </button>
              </div>
            </div>
          </form>

          <form onSubmit={addUpcomingEvent} className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="border-b border-zinc-200 pb-4">
              <h2 className="text-lg font-semibold text-zinc-950">Post Upcoming Event</h2>
              <p className="mt-1 text-sm text-zinc-500">Select a location type, event date, and description.</p>
            </div>

            <div className="mt-4 grid gap-4">
              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Location Type
                <select
                  value={eventLocationType}
                  onChange={(event) => setEventLocationType(event.target.value)}
                  className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                >
                  <option value="">Select Locations</option>
                  {locationTypes.map((locationType) => (
                    <option key={locationType} value={locationType}>
                      {locationType}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                {eventLocationType}
                <select
                  required
                  value={eventLocationId}
                  onChange={(event) => setEventLocationId(event.target.value)}
                  disabled={eventLocationOptions.length === 0}
                  className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>
                    {eventLocationOptions.length === 0 ? "No records found" : "Select a " + eventLocationType}
                  </option>
                  {eventLocationOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Date
                <input
                  required
                  type="date"
                  value={eventDate}
                  onChange={(event) => setEventDate(event.target.value)}
                  className="h-11 rounded-md border border-zinc-300 px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Description
                <textarea
                  required
                  value={eventDescription}
                  onChange={(event) => setEventDescription(event.target.value)}
                  className="min-h-32 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="Write the upcoming event description."
                />
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Paglalarawan sa Tagalog
                <textarea value={eventDescriptionFil} onChange={(event) => setEventDescriptionFil(event.target.value)} className="min-h-32 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" placeholder="Ilagay ang salin sa Tagalog." />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={disabled_button}
                  className="h-11 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2"
                >
                  {isPostingEvent ? "Posting..." : "Post Upcoming Event"}
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-200 px-4 py-4">
              <h2 className="text-base font-semibold text-zinc-950">Latest News Records</h2>
              <p className="text-sm text-zinc-500">{latestNews.length} total record{latestNews.length === 1 ? "" : "s"}</p>
            </div>

            <div className="w-full min-w-0 overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[800px] table-fixed border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-zinc-950 text-xs font-semibold uppercase tracking-wide text-white">
                  <tr>
                    <th className="w-40 px-4 py-3">Location Type</th>
                    <th className="w-44 px-4 py-3">Located in</th>
                    <th className="w-72 px-4 py-3">Description</th>
                    <th className="sticky right-0 z-30 w-52 min-w-52 bg-zinc-950 px-3 py-3 text-right shadow-[-8px_0_12px_-12px_rgba(0,0,0,0.8)]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {latestNews.map((news, index) => (
                    <tr key={news.id} className="group align-top transition odd:bg-white even:bg-zinc-50/60 hover:bg-teal-50/60">
                      <td className="px-4 py-4">
                        <span className="inline-flex rounded-md bg-teal-100 px-2.5 py-1 text-xs font-semibold text-teal-800">
                          {news.locationType}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-semibold text-zinc-950">{news.locationName}</td>
                      <td className="px-4 py-4 text-zinc-700">
                        <p className="line-clamp-4 max-w-72 break-words leading-6">{news.description}</p>
                      </td>
                      <td className={index % 2 === 0 ? "sticky right-0 z-20 bg-white px-3 py-4 shadow-[-8px_0_12px_-12px_rgba(0,0,0,0.8)] group-hover:bg-teal-50/60" : "sticky right-0 z-20 bg-zinc-50 px-3 py-4 shadow-[-8px_0_12px_-12px_rgba(0,0,0,0.8)] group-hover:bg-teal-50/60"}>
                        <div className="flex flex-nowrap justify-end gap-1.5">
                          <button type="button" onClick={() => setViewingNews(news)} className="h-9 min-w-[3.25rem] rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50">View</button>
                          <button type="button" onClick={() => openNewsEditor(news)} className="h-9 min-w-[3.25rem] rounded-md border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100">Edit</button>
                          <button
                            type="button"
                            onClick={() => { setActionFeedback(null); setPendingNewsDelete(news); }}
                            disabled={disabled_button}
                            className="h-9 min-w-[3.5rem] rounded-md bg-red-600 px-2.5 text-xs font-semibold text-white transition hover:bg-red-700"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {latestNews.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-medium text-zinc-500">No latest news posted yet.</p>
              </div>
            ) : null}
          </div>

          <div className="min-w-0 rounded-lg border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-200 px-4 py-4">
              <h2 className="text-base font-semibold text-zinc-950">Upcoming Event Records</h2>
              <p className="text-sm text-zinc-500">{upcomingEvents.length} total record{upcomingEvents.length === 1 ? "" : "s"}</p>
            </div>

            <div className="w-full min-w-0 overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[1080px] table-fixed border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-zinc-950 text-xs font-semibold uppercase tracking-wide text-white">
                  <tr>
                    <th className="w-40 px-4 py-3">Location Type</th>
                    <th className="w-44 px-4 py-3">Located in</th>
                    <th className="w-36 px-4 py-3">Date</th>
                    <th className="w-32 px-4 py-3">Image</th>
                    <th className="w-72 px-4 py-3">Description</th>
                    <th className="sticky right-0 z-30 w-52 min-w-52 bg-zinc-950 px-3 py-3 text-right shadow-[-8px_0_12px_-12px_rgba(0,0,0,0.8)]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {upcomingEvents.map((event, index) => (
                    <tr key={event.id} className="group align-top transition odd:bg-white even:bg-zinc-50/60 hover:bg-teal-50/60">
                      <td className="px-4 py-4">
                        <span className="inline-flex rounded-md bg-teal-100 px-2.5 py-1 text-xs font-semibold text-teal-800">
                          {event.locationType}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-semibold text-zinc-950">{event.locationName}</td>
                      <td className="px-4 py-4 font-semibold text-zinc-950">{event.date}</td>
                      <td className="px-4 py-4">{event.image ? <img src={event.image} alt={event.locationName + " event"} className="h-14 w-20 rounded-md object-cover" /> : <span className="text-zinc-400">â€”</span>}</td>
                      <td className="px-4 py-4 text-zinc-700">
                        <p className="line-clamp-4 max-w-72 break-words leading-6">{event.description}</p>
                      </td>
                      <td className={index % 2 === 0 ? "sticky right-0 z-20 bg-white px-3 py-4 shadow-[-8px_0_12px_-12px_rgba(0,0,0,0.8)] group-hover:bg-teal-50/60" : "sticky right-0 z-20 bg-zinc-50 px-3 py-4 shadow-[-8px_0_12px_-12px_rgba(0,0,0,0.8)] group-hover:bg-teal-50/60"}>
                        <div className="flex flex-nowrap justify-end gap-1.5">
                          <button type="button" onClick={() => setViewingEvent(event)} className="h-9 min-w-[3.25rem] rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50">View</button>
                          <button type="button" onClick={() => openEventEditor(event)} className="h-9 min-w-[3.25rem] rounded-md border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100">Edit</button>
                          <button
                            type="button"
                            onClick={() => { setActionFeedback(null); setPendingEventDelete(event); }}
                            disabled={disabled_button}
                            className="h-9 min-w-[3.5rem] rounded-md bg-red-600 px-2.5 text-xs font-semibold text-white transition hover:bg-red-700"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-medium text-zinc-500">No upcoming events posted yet.</p>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
