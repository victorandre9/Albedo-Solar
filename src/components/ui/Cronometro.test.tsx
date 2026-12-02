import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Cronometro } from "./Cronometro";

describe("Cronometro", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("mostra o tempo restante e conta para baixo", () => {
    render(<Cronometro segundosRestantes={12 * 60} />);
    expect(screen.getByRole("timer")).toHaveTextContent("12 min");
    act(() => vi.advanceTimersByTime(3 * 60 * 1000));
    expect(screen.getByRole("timer")).toHaveTextContent("9 min");
    expect(screen.getByRole("timer")).toHaveAttribute("data-estado", "atencao");
  });

  it("vira atrasado ao passar do prazo", () => {
    render(<Cronometro segundosRestantes={30} />);
    act(() => vi.advanceTimersByTime(2 * 60 * 1000));
    expect(screen.getByRole("timer")).toHaveAttribute("data-estado", "atrasado");
    expect(screen.getByRole("timer")).toHaveTextContent(/atrasado/i);
  });
});
