import { cookies } from "next/headers";
import { decryptDriveRefreshToken } from "@/app/api/admin/drive/callback/route";

export async function getGoogleDriveAccessToken() {
  const refreshCookie = (await cookies()).get("rgb-drive-refresh")?.value;
  if (!refreshCookie) throw new Error("Connect Google Drive before uploading.");
  const refreshToken = decryptDriveRefreshToken(refreshCookie);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google Drive OAuth is not configured.");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || "Could not refresh Google Drive access. Reconnect Drive.");
  }
  return data.access_token as string;
}

export async function uploadToGoogleDrive(file: File) {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!folderId) throw new Error("GOOGLE_DRIVE_FOLDER_ID is not configured.");
  const accessToken = await getGoogleDriveAccessToken();
  const metadata = {
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    parents: [folderId],
  };
  const boundary = "rgb_drive_" + crypto.randomUUID().replace(/-/g, "");
  const fileBytes = Buffer.from(await file.arrayBuffer());
  const prefix = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${metadata.mimeType}\r\n\r\n`,
  );
  const suffix = Buffer.from(`\r\n--${boundary}--`);
  const body = Buffer.concat([prefix, fileBytes, suffix]);

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,createdTime",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(body.length),
      },
      body,
      cache: "no-store",
    },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Google Drive upload failed.");
  return data as { id: string; name: string; mimeType: string; size: string; webViewLink?: string; createdTime: string };
}
