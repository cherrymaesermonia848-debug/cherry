"use client";

import { FormEvent, useState, useEffect } from "react";
import { SideBar } from "@/components/admin";
import { Fetch_toFile, Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";
import { useRouter } from "next/navigation";

type Transportation = {
  type: string;
  description: string;
  description_fil?: string;
};

type ApiResponseData = {
  message?: string;
};

const locationTypes = [
  "Barangay",
  "Beaches",
  "Cafe",
  "Heritage",
  "Resort",
  "Tourist Spot",
];

const emptyForm = {
  category: locationTypes[0],
  name: "",
  address: "",
  facebook_page: "",
  gmail: "",
  transportations: [{ type: "", description: "" }] as Transportation[],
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
  iframe_link: "",
};

export default function AddLocationsPage() {
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [selectedImagePreviews, setSelectedImagePreviews] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  const [disabled_button, setDisabled_button] = useState(false);

  useEffect(() => {
    async function Verify() {
      const response = await Fetch_to(json_route.jwt.verify);
      if (!response.success) return router.push("/auth/sign-in");
    }
    Verify();
  }, []);

  useEffect(() => {
    const previews = selectedImages.map((file) => URL.createObjectURL(file));
    setSelectedImagePreviews(previews);
    return () => previews.forEach((preview) => URL.revokeObjectURL(preview));
  }, [selectedImages]);

  const updateField = (field: keyof typeof emptyForm, value: string) => {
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

  const handleImageUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const incoming = Array.from(files);
    setSelectedImages((current) => [...current, ...incoming]);
  };

  const removeImage = (index: number) => {
    setSelectedImages((current) => current.filter((_, currentIndex) => currentIndex !== index));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (selectedImages.length === 0) {
      setMessage("Please attach at least one image before adding a location.");
      return;
    }

    setDisabled_button(true);

    const response = await Fetch_toFile(json_route.admin.add_location, selectedImages, {
      category: form.category,
      name: form.name,
      locations: form.address,
      facebook_page: form.facebook_page,
      gmail: form.gmail,
      transportations: JSON.stringify(form.transportations),
      about: form.about,
      about_fil: form.about_fil,
      history: form.history,
      history_fil: form.history_fil,
      ...(form.category === "Cafe" ? { products_and_services: form.products_and_services } : {}),
      ...(form.category === "Cafe" ? { products_and_services_fil: form.products_and_services_fil } : {}),
      ...(form.category === "Barangay" ? { information: form.information, information_fil: form.information_fil } : {}),
      ...(["Resort", "Beaches"].includes(form.category)
        ? { accommodations_and_services: form.accommodations_and_services, accommodations_and_services_fil: form.accommodations_and_services_fil }
        : {}),
      iframe_link: form.iframe_link,
    });

    if (response.success) {
      const data = response.data as ApiResponseData | null;
      setMessage(data?.message ?? "Location submitted.");
      setDisabled_button(false);
    } else {
      setMessage(response.message);
      setDisabled_button(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950 lg:pl-72">
      <SideBar />

      <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="border-b border-zinc-200 pb-5">
          <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Admin</p>
          <h1 className="mt-1 text-3xl font-semibold text-zinc-950">Add Locations</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600">
            Add a new barangay, beach, cafe, heritage site, resort, or tourist spot record.
          </p>
        </div>

        {message ? (
          <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800">
            {message}
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit}
          className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3"
        >
          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
            Location Type
            <select
              value={form.category}
              onChange={(event) => updateField("category", event.target.value)}
              className="h-11 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            >
              {locationTypes.map((locationType) => (
                <option key={locationType} value={locationType}>
                  {locationType}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
            Name
            <input
              required
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              className="h-11 rounded-md border border-zinc-300 px-3 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              placeholder="Location name"
            />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
            Address
            <input
              required
              value={form.address}
              onChange={(event) => updateField("address", event.target.value)}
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

          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700">
            Google Map Embeded Link
            <textarea
              value={form.iframe_link}
              onChange={(event) => updateField("iframe_link", event.target.value)}
              className="min-h-24 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              placeholder="Google Maps embeded link"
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
                    <textarea value={transportation.description_fil ?? ""} onChange={(event) => updateTransportation(index, "description_fil", event.target.value)} className="min-h-20 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" placeholder="Salin sa Tagalog" />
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
              placeholder="Information about this location."
            />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
            Tungkol Dito (Tagalog)
            <textarea value={form.about_fil} onChange={(event) => updateField("about_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" placeholder="Salin sa Tagalog ng paglalarawan." />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
            History of This Place
            <textarea
              value={form.history}
              onChange={(event) => updateField("history", event.target.value)}
              className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              placeholder="Share the history of this place."
            />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
            Kasaysayan ng Lugar (Tagalog)
            <textarea value={form.history_fil} onChange={(event) => updateField("history_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" placeholder="Salin sa Tagalog ng kasaysayan." />
          </label>

          {form.category === "Cafe" ? (
            <>
            <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
              Products and Services
              <textarea
                value={form.products_and_services}
                onChange={(event) => updateField("products_and_services", event.target.value)}
                className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                placeholder="Add only confirmed products and services."
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
              Mga Produkto at Serbisyo (Tagalog)
              <textarea value={form.products_and_services_fil} onChange={(event) => updateField("products_and_services_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
            </label>
            </>
          ) : null}

          {form.category === "Barangay" ? (
            <>
            <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
              Barangay Information
              <textarea
                value={form.information}
                onChange={(event) => updateField("information", event.target.value)}
                className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                placeholder="Add relevant information about this barangay."
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
              Impormasyon ng Barangay (Tagalog)
              <textarea value={form.information_fil} onChange={(event) => updateField("information_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
            </label>
            </>
          ) : null}

          {form.category === "Resort" || form.category === "Beaches" ? (
            <>
            <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
              Accommodations and Services
              <textarea
                value={form.accommodations_and_services}
                onChange={(event) => updateField("accommodations_and_services", event.target.value)}
                className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                placeholder="Add confirmed facilities, fees, or services."
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium text-zinc-700 lg:col-span-3">
              Matutuluyan at Serbisyo (Tagalog)
              <textarea value={form.accommodations_and_services_fil} onChange={(event) => updateField("accommodations_and_services_fil", event.target.value)} className="min-h-28 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
            </label>
            </>
          ) : null}

          <div className="flex flex-col gap-2 text-sm font-medium text-zinc-700 sm:col-span-2 lg:col-span-3">
            Image Upload ({selectedImages.length})
            <label
              className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-3 py-4 text-center transition hover:border-teal-600 hover:bg-teal-50"
            >
              <span className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
                Upload Images
              </span>
              <span className="max-w-full break-words text-xs font-normal text-zinc-600">
                {selectedImages.length === 0
                  ? "Choose images from your device"
                  : "Add more images"}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => {
                  handleImageUpload(event.target.files);
                  event.target.value = "";
                }}
                className="sr-only"
              />
            </label>

            {selectedImages.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {selectedImages.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex items-center gap-3 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-normal text-zinc-700"
                  >
                    {selectedImagePreviews[index] ? <img src={selectedImagePreviews[index]} alt={`Preview of ${file.name}`} className="size-16 shrink-0 rounded object-cover" /> : null}
                    <span className="min-w-0 flex-1 truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="ml-3 shrink-0 font-semibold text-red-600 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex items-end justify-end sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={disabled_button}
              style={{ opacity: disabled_button ? "0.5" : "1" }}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 sm:w-auto"
            >
              <span aria-hidden="true" className="text-lg leading-none">+</span>
              Add Location
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
