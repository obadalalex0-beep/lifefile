import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Dôležité: medzi createServerClient a getUser nič iné nevkladať.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 2FA: ak má používateľ overený druhý faktor, ale relácia ešte nie je overená kódom (aal1 → aal2)
  let needsMfa = false;
  if (user) {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    needsMfa = data?.nextLevel === "aal2" && data?.currentLevel !== "aal2";
  }

  return { response, user, needsMfa };
}
