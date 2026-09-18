import { api, quota, HttpError } from "../../../server/http.ts";
import { parseFile, MAX_FILE_BYTES } from "../../../server/import.ts";
export const POST = api(async ({ id, store, request }) => {
  await quota(store, id, 100);
  if (
    Number(request.headers.get("content-length") ?? 0) >
    MAX_FILE_BYTES + 100000
  )
    throw new HttpError(413, "Файл слишком большой");
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Выберите файл");
  if (file.size > MAX_FILE_BYTES)
    throw new HttpError(413, "Файл слишком большой");
  try {
    return Response.json({
      rows: await parseFile(file.name, Buffer.from(await file.arrayBuffer())),
    });
  } catch (error) {
    throw new HttpError(400, (error as Error).message);
  }
});
