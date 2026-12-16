import "server-only";
import { getLocale } from "@/server/current-user";
import { getDict } from "./index";

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: getDict(locale) };
}
