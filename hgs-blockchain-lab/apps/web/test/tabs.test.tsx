import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Tabs, TabPanel } from "../src/Tabs";
afterEach(cleanup);
it("provides linked tab roles, roving focus and Arrow/Home/End activation", () => {
  function Example() {
    const [tab, setTab] = useState<"a" | "b">("a");
    return (
      <>
        <Tabs<typeof tab>
          id="example"
          label="Örnek"
          tabs={[
            { value: "a", label: "Bir" },
            { value: "b", label: "İki" },
          ]}
          value={tab}
          onChange={setTab}
        />
        <TabPanel id="example" value="a" active={tab}>
          A
        </TabPanel>
        <TabPanel id="example" value="b" active={tab}>
          B
        </TabPanel>
      </>
    );
  }
  render(<Example />);
  const first = screen.getByRole("tab", { name: "Bir" });
  const second = screen.getByRole("tab", { name: "İki" });
  expect(first.getAttribute("aria-selected")).toBe("true");
  expect(second.tabIndex).toBe(-1);
  expect(
    document.getElementById(first.getAttribute("aria-controls")!),
  ).toBeTruthy();
  fireEvent.keyDown(first, { key: "ArrowRight" });
  expect(document.activeElement).toBe(second);
  expect(second.getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("tabpanel").textContent).toBe("B");
  fireEvent.keyDown(second, { key: "Home" });
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(first, { key: "End" });
  expect(document.activeElement).toBe(second);
  fireEvent.keyDown(second, { key: "ArrowRight" });
  expect(document.activeElement).toBe(first);
});
