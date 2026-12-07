import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProfileScreen from "./ProfileScreen.js";
import type { ModuleOption } from "../../lib/api.js";

const modules: ModuleOption[] = [
  { code: "COS1511", title: "Programming I", subject: "Computer Science", institution_type: "University" },
  { code: "BNK2601", title: "Bank Management", subject: "Banking", institution_type: "College" },
];

function renderProfile(institutionType: "College" | "University" | null, onSave = vi.fn().mockResolvedValue(undefined)) {
  const props = {
    modules,
    selectedModules: [],
    onModulesChange: vi.fn(),
    onSave,
    onDiscover: vi.fn(),
  };
  const view = render(<ProfileScreen {...props} institutionType={institutionType} />);
  const rerender = (type: "College" | "University" | null) =>
    view.rerender(<ProfileScreen {...props} institutionType={type} />);
  return { rerender, onSave };
}

const institutionSelect = () =>
  screen.getAllByRole("combobox", { name: "Institution" })[0] as HTMLSelectElement;

describe("ProfileScreen institution", () => {
  afterEach(cleanup);

  // Reloading /profile renders the screen before the profile has loaded.
  it("shows the saved institution once the profile loads after the first render", () => {
    const { rerender } = renderProfile(null);
    expect(institutionSelect().value).toBe("");

    rerender("College");

    expect(institutionSelect().value).toBe("College");
    expect(screen.getByText("BNK2601")).toBeInTheDocument();
    expect(screen.queryByText("COS1511")).not.toBeInTheDocument();
  });

  it("saves the loaded institution, not an empty value", async () => {
    const { rerender, onSave } = renderProfile(null);
    rerender("College");

    await userEvent.click(screen.getByRole("button", { name: /save selections/i }));

    expect(onSave).toHaveBeenCalledWith("College");
  });

  it("keeps the student's own choice when the saved value arrives later", async () => {
    const { rerender } = renderProfile(null);
    await userEvent.selectOptions(institutionSelect(), "University");

    rerender("College");

    expect(institutionSelect().value).toBe("University");
  });

  it("defaults the module request form to the loaded institution", () => {
    const { rerender } = renderProfile(null);
    rerender("College");

    const requestSelect = screen.getAllByRole("combobox", { name: "Institution" })[1] as HTMLSelectElement;
    expect(requestSelect.value).toBe("College");
  });
});
