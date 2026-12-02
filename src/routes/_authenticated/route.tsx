import { createFileRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      // Security: the owner area never reveals itself — signed-out visitors get the normal "page not found".
      if (location.pathname.startsWith("/admin")) throw notFound();
      throw redirect({ to: "/auth", search: { next: location.pathname } });
    }
    return { user: data.user };
  },
  component: () => <Outlet />,
});
