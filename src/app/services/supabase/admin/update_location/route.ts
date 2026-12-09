import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import { randomUUID } from "node:crypto";

const bucketName = "locations_image";

const categoryTableMap: Record<string, string> = {
  "Barangay": "barangay",
  "Beaches": "beaches",
  "Cafe": "cafe",
  "Heritage": "heritage",
  "Resort": "resort",
  "Tourist Spot": "touristspot",
};

export async function POST(req: NextRequest) {
  let id: number;
  let category: string;
  let fields: Record<string, unknown>;
  let images: File[] = [];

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
    const { id: _id, category: _category, ...bodyFields } = body;
    void _id;
    void _category;
    fields = bodyFields;
  }

  const table = categoryTableMap[category];

  if (!table) {
    return NextResponse.json({ success: false, error: "Category Not Exist" }, { status: 404 });
  }

  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ success: false, error: "Missing id" }, { status: 400 });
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
