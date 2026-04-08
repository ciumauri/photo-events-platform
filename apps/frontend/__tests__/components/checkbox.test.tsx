import { render, screen, fireEvent } from "@testing-library/react"
import "@testing-library/jest-dom"
import { Checkbox } from "@/components/ui/checkbox"

describe("Checkbox", () => {
  it("renderiza como checkbox com aria-checked false quando unchecked", () => {
    render(<Checkbox checked={false} />)
    const el = screen.getByRole("checkbox")
    expect(el).toHaveAttribute("aria-checked", "false")
    expect(el).toHaveAttribute("data-checked", "false")
  })

  it("mostra ícone e aria-checked true quando checked", () => {
    render(<Checkbox checked />)
    const el = screen.getByRole("checkbox")
    expect(el).toHaveAttribute("aria-checked", "true")
    expect(el).toHaveAttribute("data-checked", "true")
    expect(el.querySelector("svg")).toBeInTheDocument()
  })

  it("chama onCheckedChange com o valor invertido ao clicar", () => {
    const onCheckedChange = jest.fn()
    render(<Checkbox checked={false} onCheckedChange={onCheckedChange} />)
    fireEvent.click(screen.getByRole("checkbox"))
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it("chama onClick do utilizador após onCheckedChange", () => {
    const onCheckedChange = jest.fn()
    const onClick = jest.fn()
    render(<Checkbox checked={false} onCheckedChange={onCheckedChange} onClick={onClick} />)
    fireEvent.click(screen.getByRole("checkbox"))
    expect(onCheckedChange).toHaveBeenCalled()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it("chama só onClick quando onCheckedChange não é passado", () => {
    const onClick = jest.fn()
    render(<Checkbox checked={false} onClick={onClick} />)
    fireEvent.click(screen.getByRole("checkbox"))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it("mescla className com classes base", () => {
    render(<Checkbox checked={false} className="custom-check" data-testid="cb" />)
    expect(screen.getByTestId("cb")).toHaveClass("custom-check")
    expect(screen.getByTestId("cb")).toHaveClass("cursor-pointer")
  })
})
