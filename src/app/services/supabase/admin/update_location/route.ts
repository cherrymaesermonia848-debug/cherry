import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import { randomUUID } from "node:crypto";
import { getAdminSession } from "@/lib/admin-session";

const bucketName = "locations_image";

const categoryTableMap: Record<string, string> = {
  "Barangay": "barangay",
  "Beaches": "beaches",
  "Cafe": "cafe",
  "Heritage": "heritage",
  "Resort": "resort",
  "Tourist Spot": "touristspot",
};

const imageStrings = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && item.length > 0);
  return typeof value === "string" && value.length > 0 ? [value] : [];
};

async function imageIsShared(
  currentTable: string,
  recordId: number,
  imageUrl: string,
  imagePath: string,
  sameRecordStillUsesImage: boolean,
) {
  if (sameRecordStillUsesImage) return true;

  const locationResults = await Promise.all(
    Object.values(categoryTableMap).map((table) =>
      supabaseServer.from(table).select("id, image_src, image_dir"),
    ),
  );

  if (locationResults.some(({ error }) => error)) {
    console.error("Unable to verify whether location image is shared; preserving the storage file.");
    return true;
  }

  for (let tableIndex = 0; tableIndex < locationResults.length; tableIndex++) {
    const table = Object.values(categoryTableMap)[tableIndex];
    const rows = locationResults[tableIndex].data ?? [];
    if (rows.some((row) => {
      if (table === currentTable && Number(row.id) === recordId) return false;
      return imageStrings(row.image_dir).includes(imagePath) || imageStrings(row.image_src).includes(imageUrl);
    })) return true;
  }

  const [{ data: eventRows, error: eventError }, { data: festivalRows, error: festivalError }] = await Promise.all([
    supabaseServer.from("event").select("image_src"),
    supabaseServer.from("festival").select("image_url, image_path"),
  ]);

  if (eventError || festivalError) {
    console.error("Unable to verify whether image is used by another feature; preserving the storage file.");
    return true;
  }

  const usedByEvent = (eventRows ?? []).some((row) => imageStrings(row.image_src).includes(imageUrl));
  const usedByFestival = (festivalRows ?? []).some((row) =>
    imageStrings(row.image_path).includes(imagePath) || imageStrings(row.image_url).includes(imageUrl),
  );
  return usedByEvent || usedByFestival;
}

async function deleteLocationImage(table: string, recordId: number, imageIndex: number) {
  const { data: record, error: readError } = await supabaseServer
    .from(table)
    .select("image_src, image_dir")
    .eq("id", recordId)
    .single();

  if (readError || !record) {
    return NextResponse.json({ success: false, error: "Location record not found." }, { status: 404 });
  }

  const imageUrls = imageStrings(record.image_src);
  const imagePaths = imageStrings(record.image_dir);
  if (imageIndex >= imageUrls.length) {
    return NextResponse.json({ success: false, error: "Image not found on this location record." }, { status: 404 });
  }

  const [removedUrl] = imageUrls.splice(imageIndex, 1);
  const [removedPath] = imagePaths.splice(imageIndex, 1);
  const sameRecordStillUsesImage = imageUrls.includes(removedUrl) || Boolean(removedPath && imagePaths.includes(removedPath));
  const shared = removedPath
    ? await imageIsShared(table, recordId, removedUrl, removedPath, sameRecordStillUsesImage)
    : true;

  const { data: updatedRecord, error: updateError } = await supabaseServer
    .from(table)
    .update({ image_src: imageUrls, image_dir: imagePaths })
    .eq("id", recordId)
    .select()
    .single();

  if (updateError || !updatedRecord) {
    console.error("Supabase Image Reference Update Error: ", updateError);
    return NextResponse.json({ success: false, error: "Could not remove the image from this location." }, { status: 500 });
  }

  let storageDeleted = false;
  if (removedPath && !shared) {
    const { error: storageError } = await supabaseServer.storage.from(bucketName).remove([removedPath]);
    if (storageError) console.error("Supabase Location Image Delete Error: ", storageError);
    else storageDeleted = true;
  }

  return NextResponse.json({
    success: true,
    message: updatedRecord,
    storageDeleted,
    storageShared: shared,
    storagePathFound: Boolean(removedPath),
  }, { status: 200 });
}

export async function POST(req: NextRequest) {
  if (!await getAdminSession()) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  let id: number;
  let category: string;
  let fields: Record<string, unknown>;
  let images: File[] = [];
  let isDeleteImageAction = false;
  let deleteImageIndex: number | null = null;

  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await req.formData();
    id = Number(form.get("id"));
    category = String(form.get("category") ?? "");
    fields = {};
    form.forEach((value, key) => {
      if (key !== "id" && key !== "category" && key !== "file" && typeof value === "string") {
        fields[key] = value;
      }
    });
    images = form.getAll("file").filter((value): value is File => value instanceof File && value.size > 0);
  } else {
    const body = await req.json() as Record<string, unknown>;
    id = Number(body.id);
    category = String(body.category ?? "");
    if (Object.prototype.hasOwnProperty.call(body, "deleteImageIndex")) {
      isDeleteImageAction = true;
      const requestedIndex = Number(body.deleteImageIndex);
      deleteImageIndex = Number.isInteger(requestedIndex) && requestedIndex >= 0 ? requestedIndex : null;
    }
    const { id: _id, category: _category, deleteImageIndex: _deleteImageIndex, ...bodyFields } = body;
    void _id;
    void _category;
    void _deleteImageIndex;
    fields = bodyFields;
  }

  const table = categoryTableMap[category];

  if (!table) {
    return NextResponse.json({ success: false, error: "Category Not Exist" }, { status: 404 });
  }

  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ success: false, error: "Missing id" }, { status: 400 });
  }

  if (isDeleteImageAction) {
    if (deleteImageIndex === null) {
      return NextResponse.json({ success: false, error: "Invalid image selection." }, { status: 400 });
    }
    return deleteLocationImage(table, id, deleteImageIndex);
  }

  const uploadedPaths: string[] = [];
  if (images.some((image) => !image.type.startsWith("image/"))) {
    return NextResponse.json({ success: false, error: "Choose a valid image file." }, { status: 400 });
  }

  try {
    if (images.length > 0) {
      const imageUrls: string[] = [];
      const imageName = String(fields.name ?? id).trim().replace(/[^\w.-]+/g, "_") || String(id);

      for (const [index, image] of images.entries()) {
        const path = `${category}/${imageName}_${randomUUID()}_${index}`;
        const { data: uploadedImage, error: uploadError } = await supabaseServer.storage
          .from(bucketName)
          .upload(path, Buffer.from(await image.arrayBuffer()), { contentType: image.type, upsert: false });

        if (uploadError) {
          if (uploadedPaths.length > 0) await supabaseServer.storage.from(bucketName).remove(uploadedPaths);
          return NextResponse.json({ success: false, error: `Image upload failed: ${uploadError.message}` }, { status: 500 });
        }

        uploadedPaths.push(uploadedImage.path);
        imageUrls.push(supabaseServer.storage.from(bucketName).getPublicUrl(uploadedImage.path).data.publicUrl);
      }

      fields.image_src = imageUrls;
      fields.image_dir = uploadedPaths;
    }

    const { data, error } = await supabaseServer
      .from(table)
      .update(fields)
      .eq("id", id)
      .select();

    if (error) {
      console.error("Supabase Query Error: ", error);
      if (uploadedPaths.length > 0) await supabaseServer.storage.from(bucketName).remove(uploadedPaths);
      return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: data?.[0] ?? null }, { status: 200 });

  } catch (err) {
    console.error("Unexpected error: ", err);
    if (uploadedPaths.length > 0) await supabaseServer.storage.from(bucketName).remove(uploadedPaths);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Something went wrong" },
      { status: 500 }
    );
  }
}
