"use client";
import { Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";
import { FormEvent, useEffect, useState } from "react";
import { Fetch_toFile } from "@/utilities";
import SideBar from "./sidebar";

type Transportation = {
  type: string;
  description: string;
  description_fil?: string;
};

type ResourceRecord = {
  id: number;
  name: string;
  locations: string;
  facebook_page: string;
  gmail: string;
  transportations: Transportation[] | string | null;
  about: string;
  about_fil?: string;
  history: string;
  history_fil?: string;
  products_and_services?: string;
  products_and_services_fil?: string;
  information?: string;
  information_fil?: string;
  accommodations_and_services?: string;
  accommodations_and_services_fil?: string;
  image_src: string | string[] | null;
  image_dir?: string | string[] | null;
  iframe_link: string;
};

type ResourceManagerProps = {
  title: string;
  singularName: string;
};

type RetrieveResponseData = {
  message?: ResourceRecord[];
};

type ResourceForm = {
  name: string;
  locations: string;
  facebook_page: string;
  gmail: string;
  transportations: Transportation[];
  about: string;
  about_fil: string;
  history: string;
  history_fil: string;
  products_and_services: string;
  products_and_services_fil: string;
  information: string;
  information_fil: string;
  accommodations_and_services: string;
  accommodations_and_services_fil: string;
  image_src: string;
  iframe_link: string;
};

const emptyResourceForm: ResourceForm = {
  name: "",
  locations: "",
  facebook_page: "",
  gmail: "",
  transportations: [{ type: "", description: "" }],
  about: "",
  about_fil: "",
  history: "",
  history_fil: "",
  products_and_services: "",
  products_and_services_fil: "",
  information: "",
  information_fil: "",
  accommodations_and_services: "",
  accommodations_and_services_fil: "",
  image_src: "",
  iframe_link: "",
};

const normalizeImageUrls = (imageSource: ResourceRecord["image_src"]): string[] => {
  if (Array.isArray(imageSource)) return imageSource.filter((url): url is string => typeof url === "string" && url.length > 0);
  return typeof imageSource === "string" && imageSource.length > 0 ? [imageSource] : [];
};

const parseTransportations = (
  transportations: ResourceRecord["transportations"],
): Transportation[] => {
  if (Array.isArray(transportations)) {
    return transportations;
  }

  if (typeof transportations !== "string" || transportations.trim().length === 0) {
    return [];
  }

  try {
    const parsedTransportations = JSON.parse(transportations) as unknown;

    if (!Array.isArray(parsedTransportations)) {
      return [];
    }

    return parsedTransportations.filter((transportation): transportation is Transportation => {
      if (typeof transportation !== "object" || transportation === null) {
        return false;
      }

      return "type" in transportation && "description" in transportation;
    });
  } catch {
    return [
      {
        type: "Transportation",
        description: transportations,
      },
    ];
  }
};

export default function ResourceManager({
  title,
  singularName,
}: ResourceManagerProps) {
  const [records, setRecords] = useState<ResourceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<ResourceRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<ResourceRecord | null>(null);
  const [form, setForm] = useState<ResourceForm>(emptyResourceForm);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [selectedImagePreviews, setSelectedImagePreviews] = useState<string[]>([]);
  const [pendingDelete, setPendingDelete] = useState<ResourceRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletingImageIndex, setDeletingImageIndex] = useState<number | null>(null);
  const [imageFeedback, setImageFeedback] = useState("");
  const [feedback, setFeedback] = useState("");
  const [refresh, setRefresh] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const previews = selectedImages.map((file) => URL.createObjectURL(file));
    setSelectedImagePreviews(previews);
    return () => previews.forEach((preview) => URL.revokeObjectURL(preview));
  }, [selectedImages]);

  const openEditForm = (record: ResourceRecord) => {
    setFeedback("");
    setImageFeedback("");
    setDeletingImageIndex(null);
    setSelectedImages([]);
    setForm({
      name: record.name,
      locations: record.locations,
      facebook_page: record.facebook_page,
      gmail: record.gmail,
      transportations: parseTransportations(record.transportations).length > 0
        ? parseTransportations(record.transportations)
        : [{ type: "", description: "" }],
      about: record.about,
      about_fil: record.about_fil ?? "",
      history: record.history ?? "",
      history_fil: record.history_fil ?? "",
      products_and_services: record.products_and_services ?? "",
      products_and_services_fil: record.products_and_services_fil ?? "",
      information: record.information ?? "",
      information_fil: record.information_fil ?? "",
      accommodations_and_services: record.accommodations_and_services ?? "",
      accommodations_and_services_fil: record.accommodations_and_services_fil ?? "",
      image_src: Array.isArray(record.image_src) ? record.image_src.join(", ") : record.image_src ?? "",
      iframe_link: record.iframe_link,
    });
    setEditingRecord(record);
  };

  

  const closeEditForm = () => {
    setEditingRecord(null);
    setForm(emptyResourceForm);
    setSelectedImages([]);
    setImageFeedback("");
    setDeletingImageIndex(null);
  };

  const handleImageSelection = (files: FileList | null) => {
    setSelectedImages(files ? Array.from(files) : []);
  };

  const deleteExistingImage = async (imageIndex: number) => {
    if (!editingRecord || deletingImageIndex !== null) return;
    if (!window.confirm("Delete this image from the location? This cannot be undone.")) return;

    setDeletingImageIndex(imageIndex);
    setImageFeedback("");
    try {
      const response = await Fetch_to(json_route.admin.update_location, {
        id: editingRecord.id,
        category: title,
        deleteImageIndex: imageIndex,
      });

      if (!response.success) {
        setImageFeedback(`Image could not be deleted: ${response.message ?? "Please try again."}`);
        return;
      }

      const responseData = response.data as { message?: ResourceRecord; storageDeleted?: boolean; storageShared?: boolean; storagePathFound?: boolean } | null;
      const updatedRecord = responseData?.message;
      if (!updatedRecord) {
        setImageFeedback("Image was removed, but the updated record could not be loaded. Refresh before continuing.");
        return;
      }

      setEditingRecord((current) => current ? { ...current, ...updatedRecord } : current);
      setRecords((current) => current.map((record) => record.id === editingRecord.id ? { ...record, ...updatedRecord } : record));
      setSelectedRecord((current) => current?.id === editingRecord.id ? { ...current, ...updatedRecord } : current);
      setForm((current) => ({ ...current, image_src: normalizeImageUrls(updatedRecord.image_src).join(", ") }));
      setImageFeedback(
        responseData?.storageShared
          ? "Image removed from this location. The shared storage file was kept."
          : responseData?.storagePathFound && !responseData.storageDeleted
            ? "Image removed from this location, but storage cleanup failed."
            : "Image deleted from this location.",
      );
    } catch {
      setImageFeedback("Image could not be deleted. Please try again.");
    } finally {
      setDeletingImageIndex(null);
    }
  };

  const updateField = (field: keyof ResourceForm, value: string) => {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));
  };

  const updateTransportation = (
    index: number,
    field: keyof Transportation,
    value: string,
  ) => {
    setForm((currentForm) => ({
      ...currentForm,
      transportations: currentForm.transportations.map((transportation, currentIndex) => {
        if (currentIndex !== index) {
          return transportation;
        }

        return {
          ...transportation,
          [field]: value,
        };
      }),
    }));
  };

  const addTransportation = () => {
    setForm((currentForm) => ({
      ...currentForm,
      transportations: [
        ...currentForm.transportations,
        {
          type: "",
          description: "",
        },
      ],
    }));
  };

  const removeTransportation = (index: number) => {
    setForm((currentForm) => ({
      ...currentForm,
      transportations:
        currentForm.transportations.length > 1
          ? currentForm.transportations.filter((_, currentIndex) => currentIndex !== index)
          : currentForm.transportations,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (editingRecord === null) return;

    setIsSaving(true);
    setFeedback("");

    try {
      const {
        products_and_services,
        products_and_services_fil,
        information,
        information_fil,
        accommodations_and_services,
        accommodations_and_services_fil,
        image_src: _imageSrc,
        ...baseFields
      } = form;
      void _imageSrc;
      const payload = {
        id: editingRecord.id,
        category: title,
        ...baseFields,
        ...(title === "Cafe" ? { products_and_services } : {}),
        ...(title === "Cafe" ? { products_and_services_fil } : {}),
        ...(title === "Barangay" ? { information, information_fil } : {}),
        ...(["Resort", "Beaches"].includes(title)
          ? { accommodations_and_services, accommodations_and_services_fil }
          : {}),
        transportations: JSON.stringify(form.transportations),
      };
      const response = selectedImages.length > 0
        ? await Fetch_toFile(json_route.admin.update_location, selectedImages, payload)
        : await Fetch_to(json_route.admin.update_location, payload);

      if (!response.success) {
        setFeedback(`Update failed: ${response.message ?? "Please try again."}`);
        return;
      }

      const responseData = response.data as { message?: ResourceRecord } | null;
      const updatedRecord = responseData?.message;
      setRecords((currentRecords) =>
        currentRecords.map((record) =>
          record.id === editingRecord.id ? { ...record, ...form, ...(updatedRecord ?? {}) } : record
        )
      );

      setSelectedRecord((currentRecord) =>
        currentRecord?.id === editingRecord.id ? { ...currentRecord, ...form, ...(updatedRecord ?? {}) } : currentRecord
      );

      closeEditForm();
      setFeedback(`${singularName} updated successfully.`);
    } catch {
      setFeedback(`Unable to update this ${singularName.toLowerCase()}. Please try again.`);
    } finally {
      setIsSaving(false);
      setRefresh((current) => !current);
    }
  };

  const confirmDeleteRecord = async () => {
    if (pendingDelete === null) {
      return;
    }

    const recordToDelete = pendingDelete;

    setIsDeleting(true);
    setFeedback("");
    try {
      const response = await Fetch_to(json_route.admin.delete_location, { id: recordToDelete.id, category: title });
      if (!response.success) {
        setFeedback(`Delete failed: ${response.message ?? "Please try again."}`);
        return;
      }
      setRecords((currentRecords) => currentRecords.filter((record) => record.id !== recordToDelete.id));
      setPendingDelete(null);
      if (selectedRecord?.id === recordToDelete.id) setSelectedRecord(null);
      setFeedback(`${singularName} deleted.`);
    } catch {
      setFeedback(`Unable to delete this ${singularName.toLowerCase()}. Please try again.`);
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    async function Retrieve() {
      setIsLoading(true);
      const response = await Fetch_to(json_route.admin.retrieve_location, { category: title });
      
      if (response.success) {
        const data = response.data as RetrieveResponseData | null;
        const fetchedRecords = Array.isArray(data?.message) ? data.message : [];
        setRecords([...fetchedRecords].sort((a, b) => b.id - a.id));
      }

      setIsLoading(false);
    }
    Retrieve();
  }, [title, refresh]);

  const filteredRecords = searchQuery.trim().length > 0
    ? records.filter((record) => {
        const query = searchQuery.trim().toLowerCase();
        return (
          record.name.toLowerCase().includes(query) ||
          record.locations.toLowerCase().includes(query) ||
          (record.gmail ?? "").toLowerCase().includes(query)
        );
      })
    : records;

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950 lg:pl-72">
      <SideBar />

      <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="border-b border-zinc-200 pb-5">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Admin</p>
            <h1 className="mt-1 text-3xl font-semibold text-zinc-950">{title}</h1>
          </div>
        </div>

        {pendingDelete ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 px-4 py-6">
            <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-5 shadow-xl">
              <h2 className="text-lg font-semibold text-zinc-950">Delete record?</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600">
                Are you sure you want to delete <span className="font-semibold text-zinc-950">{pendingDelete.name}</span>?
              </p>
              {feedback ? <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{feedback}</p> : null}

              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPendingDelete(null)}
                  className="h-11 rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteRecord}
                  disabled={isDeleting}
                  className="h-11 rounded-md bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                >
                  {isDeleting ? "Deleting…" : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {feedback ? <p role="status" className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">{feedback}</p> : null}

        {editingRecord ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 px-4 py-6">
            <form
              onSubmit={handleSubmit}
              className="grid max-h-[90vh] w-full max-w-5xl gap-4 overflow-y-auto rounded-lg border border-zinc-200 bg-white p-4 shadow-xl sm:grid-cols-2 lg:grid-cols-3"
            >
              <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-3 sm:col-span-2 lg:col-span-3">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950">Edit {singularName}</h2>
                  <p className="text-sm text-zinc-500">Update the selected record.</p>
                </div>
                <button
                  type="button"
                  onClick={closeEditForm}
                  className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100"
                >
                  Close
                </button>
              </div>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Name
                <input
                  required
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  className="h-11 rounded-md border border-zinc-300 px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder={`${singularName} name`}
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Locations
                <input
                  required
                  value={form.locations}
                  onChange={(event) => updateField("locations", event.target.value)}
                  className="h-11 rounded-md border border-zinc-300 px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="Barangay or full address"
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Facebook Page
                <input
                  value={form.facebook_page}
                  onChange={(event) => updateField("facebook_page", event.target.value)}
                  className="h-11 rounded-md border border-zinc-300 px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="https://facebook.com/page"
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Gmail
                <input
                  type="email"
                  value={form.gmail}
                  onChange={(event) => updateField("gmail", event.target.value)}
                  className="h-11 rounded-md border border-zinc-300 px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="name@gmail.com"
                />
              </label>

              <div className="flex flex-col gap-3 text-sm font-medium text-zinc-700 sm:col-span-2 lg:col-span-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span>Transportations</span>
                  <button
                    type="button"
                    onClick={addTransportation}
                    className="h-10 rounded-md border border-teal-700 px-4 text-sm font-semibold text-teal-700 transition hover:bg-teal-50"
                  >
                    Add transportation
                  </button>
                </div>

                <div className="flex flex-col gap-3">
                  {form.transportations.map((transportation, index) => (
                    <div
                      key={index}
                      className="grid gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-[180px_1fr_auto]"
                    >
                      <label className="flex flex-col gap-2">
                        Type
                        <input
                          required
                          value={transportation.type}
                          onChange={(event) => updateTransportation(index, "type", event.target.value)}
                          className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                          placeholder="Motor, bus, van"
                        />
                      </label>

                      <label className="flex flex-col gap-2">
                        Description
                        <textarea
                          required
                          value={transportation.description}
                          onChange={(event) => updateTransportation(index, "description", event.target.value)}
                          className="min-h-20 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                          placeholder="Example: You can ride a motor from the town proper."
                        />
                      </label>

                      <label className="flex flex-col gap-2 sm:col-span-2">
                        Paglalarawan sa Tagalog
                        <textarea
                          value={transportation.description_fil ?? ""}
                          onChange={(event) => updateTransportation(index, "description_fil", event.target.value)}
                          className="min-h-20 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                          placeholder="Salin sa Tagalog ng paglalarawan ng transportasyon"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => removeTransportation(index)}
                        disabled={form.transportations.length === 1}
                        className="h-11 self-end rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                About
                <textarea
                  required
                  value={form.about}
                  onChange={(event) => updateField("about", event.target.value)}
                  className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder={`Information about the ${singularName.toLowerCase()}.`}
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                Tungkol Dito (Tagalog)
                <textarea
                  value={form.about_fil}
                  onChange={(event) => updateField("about_fil", event.target.value)}
                  className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="Ilagay ang salin sa Tagalog ng paglalarawan."
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                History of This Place
                <textarea
                  value={form.history}
                  onChange={(event) => updateField("history", event.target.value)}
                  className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder={`History of the ${singularName.toLowerCase()}.`}
                />
              </label>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                Kasaysayan ng Lugar (Tagalog)
                <textarea
                  value={form.history_fil}
                  onChange={(event) => updateField("history_fil", event.target.value)}
                  className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="Ilagay ang salin sa Tagalog ng kasaysayan."
                />
              </label>

              {title === "Cafe" ? (
                <>
                <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                  Products and Services
                  <textarea
                    value={form.products_and_services}
                    onChange={(event) => updateField("products_and_services", event.target.value)}
                    className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    placeholder="Confirmed products and services"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                  Mga Produkto at Serbisyo (Tagalog)
                  <textarea value={form.products_and_services_fil} onChange={(event) => updateField("products_and_services_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
                </label>
                </>
              ) : null}
              {title === "Barangay" ? (
                <>
                <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                  Barangay Information
                  <textarea
                    value={form.information}
                    onChange={(event) => updateField("information", event.target.value)}
                    className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    placeholder="Relevant information about this barangay"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                  Impormasyon ng Barangay (Tagalog)
                  <textarea value={form.information_fil} onChange={(event) => updateField("information_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
                </label>
                </>
              ) : null}
              {["Resort", "Beaches"].includes(title) ? (
                <>
                <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                  Accommodations and Services
                  <textarea
                    value={form.accommodations_and_services}
                    onChange={(event) => updateField("accommodations_and_services", event.target.value)}
                    className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    placeholder="Confirmed facilities, fees, and services"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
                  Matutuluyan at Serbisyo (Tagalog)
                  <textarea value={form.accommodations_and_services_fil} onChange={(event) => updateField("accommodations_and_services_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
                </label>
                </>
              ) : null}

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 sm:col-span-2">
                Image Source
                <input
                  readOnly
                  value={form.image_src}
                  className="h-11 rounded-md border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-700"
                  placeholder="Image path or filename"
                />
              </label>

              <div className="flex flex-col gap-3 text-sm font-medium text-zinc-700 sm:col-span-2 lg:col-span-3">
                <span>Location Images</span>
                {normalizeImageUrls(editingRecord.image_src).length > 0 ? (
                  <div>
                    <p className="mb-2 text-xs font-medium text-zinc-500">Current image{normalizeImageUrls(editingRecord.image_src).length === 1 ? "" : "s"}</p>
                    <div className="flex flex-wrap gap-3">
                      {normalizeImageUrls(editingRecord.image_src).map((imageUrl, index) => (
                        <div key={`${imageUrl}-${index}`} className="flex w-24 flex-col gap-2">
                          <img src={imageUrl} alt={`${editingRecord.name} current image ${index + 1}`} className="size-24 rounded-md border border-zinc-200 object-cover" />
                          <button type="button" onClick={() => void deleteExistingImage(index)} disabled={deletingImageIndex !== null || isSaving} className="rounded-md border border-red-300 px-2 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">
                            {deletingImageIndex === index ? "Deleting..." : "Delete Image"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : <p className="text-xs font-normal text-zinc-500">No image is currently saved.</p>}
                {imageFeedback ? <p role="status" className="text-xs font-medium text-zinc-700">{imageFeedback}</p> : null}
                <label className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-3 py-4 text-center transition hover:border-teal-600 hover:bg-teal-50">
                  <span className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Choose Image / Upload Image</span>
                  <span className="text-xs font-normal text-zinc-600">Selecting image files will replace the current image set when you save.</span>
                  <input type="file" accept="image/*" multiple onChange={(event) => { handleImageSelection(event.target.files); event.target.value = ""; }} className="sr-only" />
                </label>
                {selectedImages.length > 0 ? (
                  <div>
                    <p className="mb-2 text-xs font-medium text-zinc-500">New image preview</p>
                    <div className="flex flex-wrap gap-3">
                      {selectedImages.map((file, index) => (
                        <div key={`${file.name}-${index}`} className="flex w-24 flex-col gap-1">
                          {selectedImagePreviews[index] ? <img src={selectedImagePreviews[index]} alt={`Preview of ${file.name}`} className="size-24 rounded-md border border-zinc-200 object-cover" /> : null}
                          <span className="truncate text-xs font-normal text-zinc-600">{file.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
                Iframe Link
                <textarea
                  value={form.iframe_link}
                  onChange={(event) => updateField("iframe_link", event.target.value)}
                  className="min-h-24 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  placeholder="Google Maps iframe link"
                />
              </label>

              <div className="flex flex-col-reverse gap-3 sm:col-span-2 sm:flex-row sm:justify-end lg:col-span-3">
                {feedback ? <p role="alert" className="self-center text-sm text-red-700 sm:mr-auto">{feedback}</p> : null}
                <button
                  type="button"
                  onClick={closeEditForm}
                  className="h-11 rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-11 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {selectedRecord ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 px-4 py-6">
            <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-xl">
              <div className="flex flex-col gap-4 border-b border-zinc-200 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-medium uppercase tracking-wide text-teal-700">{singularName} Details</p>
                  <h2 className="mt-1 text-2xl font-semibold text-zinc-950">{selectedRecord.name}</h2>
                  <p className="mt-1 text-sm text-zinc-500">ID #{selectedRecord.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="h-10 rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100"
                >
                  Close
                </button>
              </div>

              <div className="grid gap-5 p-5 lg:grid-cols-[1fr_0.8fr]">
                <div className="grid gap-4">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">About</h3>
                    <p className="mt-2 break-words rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">
                      {selectedRecord.about || "N/A"}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">History of This Place</h3>
                    <p className="mt-2 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">
                      {selectedRecord.history || "N/A"}
                    </p>
                  </div>

                  {title === "Cafe" && selectedRecord.products_and_services ? (
                    <div>
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Products and Services</h3>
                      <p className="mt-2 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">{selectedRecord.products_and_services}</p>
                    </div>
                  ) : null}
                  {title === "Barangay" && selectedRecord.information ? (
                    <div>
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Information</h3>
                      <p className="mt-2 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">{selectedRecord.information}</p>
                    </div>
                  ) : null}
                  {["Resort", "Beaches"].includes(title) && selectedRecord.accommodations_and_services ? (
                    <div>
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Accommodations and Services</h3>
                      <p className="mt-2 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">{selectedRecord.accommodations_and_services}</p>
                    </div>
                  ) : null}

                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Transportations</h3>
                    <div className="mt-2 grid gap-3">
                      {parseTransportations(selectedRecord.transportations).length > 0 ? (
                        parseTransportations(selectedRecord.transportations).map((transportation, index) => (
                          <div key={`${transportation.type}-${index}`} className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
                            <span className="inline-flex rounded bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-800">
                              {transportation.type}
                            </span>
                            <p className="mt-2 text-sm leading-6 text-zinc-700">{transportation.description}</p>
                          </div>
                        ))
                      ) : (
                        <p className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-500">N/A</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Location</h3>
                    <p className="mt-1 text-sm font-semibold text-zinc-950">{selectedRecord.locations || "N/A"}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Gmail</h3>
                    <p className="mt-1 break-words text-sm text-zinc-700">{selectedRecord.gmail || "N/A"}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Facebook Page</h3>
                    <p className="mt-1 break-words text-sm text-zinc-700">{selectedRecord.facebook_page || "N/A"}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Image</h3>
                    <p className="mt-1 break-words text-sm text-zinc-700">{Array.isArray(selectedRecord.image_src) ? selectedRecord.image_src.join(", ") || "N/A" : selectedRecord.image_src || "N/A"}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Map</h3>
                    <p className="mt-1 break-words text-sm text-zinc-700">{selectedRecord.iframe_link || "N/A"}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        

        <div className="min-w-0 max-w-full rounded-xl border border-zinc-200 bg-white shadow-[0_8px_24px_-18px_rgba(15,23,42,0.35)]">
          <div className="flex flex-col gap-4 border-b border-zinc-200 bg-white px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-zinc-950">{singularName} Records</h2>
              <p className="mt-1 text-sm text-zinc-500">
                <span className="font-semibold text-zinc-700">{filteredRecords.length}</span> of {records.length} record{records.length === 1 ? "" : "s"}
                {searchQuery ? " matching search" : ""}
              </p>
            </div>

            <div className="w-full sm:max-w-sm sm:flex-1 sm:self-center">
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                aria-label={`Search ${singularName.toLowerCase()} records`}
                placeholder={`Search ${singularName.toLowerCase()}...`}
                className="h-11 w-full rounded-lg border border-zinc-300 bg-zinc-50/60 px-4 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 hover:border-zinc-400 focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1370px] table-fixed border-separate border-spacing-0 text-left text-sm">
              <thead className="bg-teal-950 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
                <tr>
                  <th className="w-40 border-b border-white/10 px-5 py-4">Name</th>
                  <th className="w-44 border-b border-white/10 px-5 py-4">Locations</th>
                  <th className="w-48 border-b border-white/10 px-5 py-4">Facebook</th>
                  <th className="w-44 border-b border-white/10 px-5 py-4">Gmail</th>
                  <th className="w-56 border-b border-white/10 px-5 py-4">Transportations</th>
                  <th className="w-64 border-b border-white/10 px-5 py-4">About</th>
                  <th className="w-44 border-b border-white/10 px-5 py-4">Image</th>
                  <th className="w-44 border-b border-white/10 px-5 py-4">Map</th>
                  <th className="sticky right-0 z-30 w-48 min-w-48 border-b border-white/10 bg-teal-950 px-4 py-4 text-right shadow-[-10px_0_18px_-16px_rgba(15,23,42,0.9)]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100/90">
                {isLoading
                  ? Array.from({ length: 5 }).map((_, index) => (
                    <tr key={index} className="animate-pulse">
                      {Array.from({ length: 9 }).map((__, cellIndex) => (
                      <td key={cellIndex} className="px-5 py-5">
                        <div className="h-4 rounded-md bg-zinc-100" />
                          {cellIndex === 0 || cellIndex === 4 || cellIndex === 5 ? (
                            <div className="mt-2 h-3 w-2/3 rounded bg-zinc-100" />
                          ) : null}
                        </td>
                      ))}
                    </tr>
                  ))
                  : filteredRecords.map((record, index) => (
                  <tr
                    key={record.id}
                    onClick={() => setSelectedRecord(record)}
                    className="group cursor-pointer align-top transition-colors odd:bg-white even:bg-zinc-50/60 hover:bg-teal-50/70"
                  >
                    <td className="px-5 py-5">
                      <div className="break-words font-semibold leading-5 text-zinc-950">{record.name}</div>
                      <div className="mt-1.5 text-xs font-medium text-zinc-400">ID #{record.id}</div>
                    </td>
                    <td className="px-5 py-5 text-sm leading-6 text-zinc-700">
                      <span className="line-clamp-3 break-words">{record.locations}</span>
                    </td>
                    <td className="px-5 py-5">
                      {record.facebook_page ? (
                        <a
                          href={record.facebook_page}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 max-w-full items-center rounded-md bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 underline-offset-2 transition hover:bg-sky-100 hover:underline"
                        >
                          <span className="min-w-0 truncate">{record.facebook_page}</span>
                        </a>
                      ) : (
                        <span className="text-zinc-400">N/A</span>
                      )}
                    </td>
                    <td className="px-5 py-5">
                      {record.gmail ? (
                        <a
                          href={`mailto:${record.gmail}`}
                          className="inline-flex min-w-0 max-w-full items-center rounded-md bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 underline-offset-2 transition hover:bg-zinc-200 hover:underline"
                        >
                          <span className="min-w-0 truncate">{record.gmail}</span>
                        </a>
                      ) : (
                        <span className="text-zinc-400">N/A</span>
                      )}
                    </td>
                    <td className="px-5 py-5 text-zinc-700">
                      <div className="flex flex-col gap-2">
                        {parseTransportations(record.transportations).map((transportation, index) => (
                          <div key={`${transportation.type}-${index}`} className="rounded-lg border border-zinc-200/80 bg-white p-2.5 shadow-sm shadow-zinc-950/[0.02]">
                            <span className="mb-1 inline-flex rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">
                              {transportation.type}
                            </span>
                            <p className="line-clamp-3 break-words text-xs leading-5 text-zinc-600">{transportation.description}</p>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-5 text-sm leading-6 text-zinc-600">
                      <p className="line-clamp-4 max-w-64 break-words">{record.about}</p>
                    </td>
                    <td className="px-5 py-5">
                      <span className="inline-flex max-w-full rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800">
                        <span className="truncate">{Array.isArray(record.image_src) ? record.image_src.join(", ") : record.image_src}</span>
                      </span>
                    </td>
                    <td className="px-5 py-5">
                      {record.iframe_link ? (
                        <span className="inline-flex max-w-full rounded-md bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                          <span className="truncate">{record.iframe_link}</span>
                        </span>
                      ) : (
                        <span className="text-zinc-400">N/A</span>
                      )}
                    </td>
                    <td className={`sticky right-0 z-20 px-4 py-5 shadow-[-10px_0_18px_-16px_rgba(15,23,42,0.9)] group-hover:bg-teal-50/70 ${index % 2 === 0 ? "bg-white" : "bg-zinc-50"}`}>
                      <div className="flex flex-nowrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedRecord(record);
                          }}
                          className="h-9 min-w-[3.25rem] rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditForm(record);
                          }}
                          className="h-9 min-w-[3.25rem] rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 transition hover:border-teal-300 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setFeedback("");
                            setPendingDelete(record);
                          }}
                          className="h-9 min-w-[3.5rem] rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-1"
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

          {!isLoading && filteredRecords.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-medium text-zinc-500">
                {records.length === 0
                  ? "No records loaded yet."
                  : `No ${singularName.toLowerCase()} match "${searchQuery}".`}
              </p>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
