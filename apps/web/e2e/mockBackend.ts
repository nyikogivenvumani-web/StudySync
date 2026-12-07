import type { Page, Route } from "@playwright/test";
import { API_URL, SUPABASE_URL } from "./env";

// In-memory stand-ins for Supabase Auth and the StudySync API. They answer the
// browser's real HTTP requests, so the app runs exactly as in production.

export type TestUser = {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: "student" | "admin";
};

export const STUDENT: TestUser = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "student@studysync.test",
  password: "Student#Test2026",
  fullName: "Thandi Mokoena",
  role: "student",
};

export const ADMIN: TestUser = {
  id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  email: "admin@studysync.test",
  password: "Admin#Test2026",
  fullName: "Test Admin",
  role: "admin",
};

const MODULES = [
  { id: "mod-cos1511", code: "COS1511", title: "Introduction to Programming I", subject: "Computer Science", institution_type: "University" },
  { id: "mod-mat2611", code: "MAT2611", title: "Linear Algebra II & Matrix Methods", subject: "Mathematics", institution_type: "University" },
];

function room(id: string, moduleCode: string, title: string, status: "open" | "closed", occupancy = 3) {
  const mod = MODULES.find((m) => m.code === moduleCode)!;
  return {
    id,
    module_id: mod.id,
    module_code: mod.code,
    module_title: mod.title,
    title,
    status,
    created_by: ADMIN.id,
    created_at: new Date().toISOString(),
    closed_at: status === "closed" ? new Date().toISOString() : null,
    occupancy,
    max_participants: 20,
    is_full: occupancy >= 20,
  };
}

const ROOMS = {
  openRooms: [
    room("room-cos-1", "COS1511", "Pointers revision", "open"),
    room("room-mat-1", "MAT2611", "Eigenvalues drill", "open"),
  ],
  closedRooms: [room("room-cos-0", "COS1511", "Loops recap", "closed", 0)],
};

const PEERS = [
  { id: "33333333-3333-3333-3333-333333333333", full_name: "Sipho Dlamini" },
  { id: "44444444-4444-4444-4444-444444444444", full_name: "Ayesha Patel" },
];

function checklistFor(roomId: string) {
  if (roomId !== "room-cos-1") return [];
  const item = (n: number, title: string, by: { id: string; full_name: string }, done: boolean) => ({
    id: `item-${n}`,
    room_id: roomId,
    created_by: by.id,
    title,
    is_completed: done,
    created_at: new Date(Date.now() - (10 - n) * 60_000).toISOString(),
    profiles: by,
  });
  return [
    item(1, "Read chapter 6: pointers and arrays", { id: STUDENT.id, full_name: STUDENT.fullName }, true),
    item(2, "Finish past-paper question 3", PEERS[0], false),
    item(3, "Summarise memory allocation notes", PEERS[1], false),
  ];
}

function statusesFor(roomId: string) {
  if (roomId !== "room-cos-1") return [];
  return [
    { user_id: PEERS[0].id, status: "Past paper Q3", profiles: PEERS[0] },
    { user_id: PEERS[1].id, status: "Summarising notes", profiles: PEERS[1] },
  ];
}

type ForumPost = {
  id: string;
  module_id: string;
  author_id: string;
  author_name: string;
  content: string;
  is_pinned: boolean;
  edited_at: string | null;
  created_at: string;
};

export type MockBackend = {
  /** Module codes the signed-in student has saved on their profile. */
  myModules: string[];
  forumPosts: ForumPost[];
};

function corsHeaders(route: Route): Record<string, string> {
  const request = route.request();
  return {
    "access-control-allow-origin": request.headers()["origin"] ?? "*",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers":
      request.headers()["access-control-request-headers"] ?? "authorization,content-type,apikey",
  };
}

function json(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders(route),
    body: JSON.stringify(body),
  });
}

function session(user: TestUser) {
  return {
    access_token: `e2e-token-${user.id}`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: `e2e-refresh-${user.id}`,
    user: {
      id: user.id,
      aud: "authenticated",
      role: "authenticated",
      email: user.email,
      app_metadata: { provider: "email" },
      user_metadata: { full_name: user.fullName },
      created_at: "2026-11-23T00:00:00Z",
    },
  };
}

/**
 * Install the fake Supabase Auth and API on a page. Only `users` can log in;
 * the API identifies the caller from the bearer token, like the real one.
 */
export async function mockBackend(page: Page, users: TestUser[] = [STUDENT, ADMIN]) {
  const state: MockBackend = {
    myModules: ["COS1511"],
    forumPosts: [
      {
        id: "post-1",
        module_id: "mod-cos1511",
        author_id: ADMIN.id,
        author_name: "Test Admin",
        content: "Assignment 2 is due on Friday.",
        is_pinned: true,
        edited_at: null,
        created_at: new Date(Date.now() - 3_600_000).toISOString(),
      },
    ],
  };

  const userFromToken = (route: Route) => {
    const token = (route.request().headers()["authorization"] ?? "").replace("Bearer ", "");
    return users.find((u) => token === `e2e-token-${u.id}`);
  };

  // --- Supabase Auth ---
  await page.route(`${SUPABASE_URL}/**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: corsHeaders(route) });
    const url = new URL(request.url());

    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      const { email, password } = request.postDataJSON() as { email: string; password: string };
      const user = users.find((u) => u.email === email && u.password === password);
      if (!user) {
        return json(route, 400, {
          code: 400,
          error_code: "invalid_credentials",
          msg: "Invalid login credentials",
        });
      }
      return json(route, 200, session(user));
    }
    if (url.pathname === "/auth/v1/logout") {
      return route.fulfill({ status: 204, headers: corsHeaders(route) });
    }
    return json(route, 404, { msg: `Not mocked: ${request.method()} ${url.pathname}` });
  });

  // --- StudySync API ---
  await page.route(`${API_URL}/**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: corsHeaders(route) });
    const { pathname } = new URL(request.url());
    const method = request.method();
    const user = userFromToken(route);

    if (method === "GET" && pathname === "/api/modules") return json(route, 200, { modules: MODULES });
    if (method === "GET" && pathname === "/api/rooms") return json(route, 200, ROOMS);

    const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)(\/.*)?$/);
    if (roomMatch) {
      const [, roomId, sub = ""] = roomMatch;
      const found = [...ROOMS.openRooms, ...ROOMS.closedRooms].find((r) => r.id === roomId);
      if (!found) return json(route, 404, { error: "Room not found" });
      if (method === "GET" && sub === "") return json(route, 200, { room: found });
      if (method === "GET" && sub === "/checklist") return json(route, 200, { items: checklistFor(roomId) });
      if (method === "GET" && sub === "/status") return json(route, 200, { statuses: statusesFor(roomId) });
      if (method === "GET" && sub === "/timer") {
        return json(route, 200, {
          timer: {
            room_id: roomId,
            phase: "focus",
            phase_duration_minutes: 50,
            phase_end_at: new Date(Date.now() + 32 * 60_000).toISOString(),
            is_running: true,
          },
        });
      }
      if (method === "POST" && sub === "/join") return json(route, 200, { occupancy: found.occupancy + 1 });
      if (method === "POST" && sub === "/leave") return json(route, 200, {});
      // Keep the real Daily.co video SDK out of the test run.
      if (method === "POST" && sub === "/video-token") return json(route, 503, { error: "Video service is not configured" });
    }

    const forumMatch = pathname.match(/^\/api\/modules\/([^/]+)\/forum$/);
    if (forumMatch) {
      const moduleId = forumMatch[1];
      if (method === "GET") {
        return json(route, 200, { posts: state.forumPosts.filter((p) => p.module_id === moduleId) });
      }
      if (method === "POST") {
        if (!user) return json(route, 401, { error: "Missing or invalid authorization header" });
        const { content } = request.postDataJSON() as { content: string };
        const post: ForumPost = {
          id: `post-${state.forumPosts.length + 1}`,
          module_id: moduleId,
          author_id: user.id,
          author_name: user.fullName,
          content,
          is_pinned: false,
          edited_at: null,
          created_at: new Date().toISOString(),
        };
        state.forumPosts.push(post);
        return json(route, 201, { post });
      }
    }

    // Everything below needs a signed-in user, as in the real API.
    if (!user) return json(route, 401, { error: "Missing or invalid authorization header" });

    if (method === "GET" && pathname === "/api/profile") {
      return json(route, 200, { id: user.id, email: user.email, role: user.role, institution_type: "University" });
    }
    if (method === "GET" && pathname === "/api/profile/modules") {
      return json(route, 200, { module_codes: state.myModules });
    }
    if (method === "PUT" && pathname === "/api/profile/modules") {
      state.myModules = (request.postDataJSON() as { module_codes: string[] }).module_codes;
      return json(route, 200, { module_codes: state.myModules });
    }
    if (method === "PUT" && pathname === "/api/profile") return json(route, 200, {});

    return json(route, 404, { error: `Not mocked: ${method} ${pathname}` });
  });

  return state;
}

/** Fill in and submit the log-in form. */
export async function logIn(page: Page, user: Pick<TestUser, "email" | "password">, as: "Student" | "Admin" = "Student") {
  await page.goto("/");
  await page.getByLabel("Email address").fill(user.email);
  await page.getByRole("group", { name: "Log in as" }).getByRole("button", { name: as }).click();
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.locator("#auth-form").getByRole("button", { name: "Log in" }).click();
}
