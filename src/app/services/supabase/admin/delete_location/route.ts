import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import { getAdminSession } from "@/lib/admin-session";

const categoryTableMap: Record<string, string> = {
  "Barangay": "barangay",
  "Beaches": "beaches",
  "Cafe": "cafe",
  "Heritage": "heritage",
  "Resort": "resort",
  "Tourist Spot": "touristspot",
};

const bucketName = "locations_image";

export async function POST(req: NextRequest) {
  if (!await getAdminSession()) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  const { id, category } = await req.json();

  const table = categoryTableMap[category];

  if (!table) {
    return NextResponse.json({ success: false, error: "Category Not Exist" }, { status: 404 });
  }

  try {
    // 1. Get the image path before the row is gone
    const { data: row, error: fetchError } = await supabaseServer
      .from(table)
      .select("image_dir")
      .eq("id", id)
      .single();

    if (fetchError) {
      console.error("Supabase Fetch Error: ", fetchError);
      return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
    }

    // 2. Delete the image from storage, if one exists
    if (row?.image_dir) {
      const { error: storageError } = await supabaseServer
        .storage
        .from(bucketName)
        .remove([row.image_dir]);

      if (storageError) {
        // Log it but don't block the row delete on a missing/already-gone file
        console.error("Supabase Storage Delete Error: ", storageError);
      }
    }

    // 3. Delete the row
    const { error: deleteError } = await supabaseServer
      .from(table)
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error("Supabase Query Error: ", deleteError);
      return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "Deleted Successfully" }, { status: 200 });

  } catch (err) {
    console.error("Unexpected error: ", err);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Something went wrong" },
      { status: 500 }
    );
  }
}
