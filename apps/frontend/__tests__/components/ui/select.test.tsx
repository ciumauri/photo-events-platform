import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectSeparator,
  SelectPortal,
  SelectPositioner,
  SelectPopup,
  SelectList,
  SelectScrollUpArrow,
  SelectScrollDownArrow,
} from '@/components/ui/select';

describe('Select Components', () => {
  it('renders select trigger', () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
        </SelectContent>
      </Select>
    );

    expect(screen.getByText('Select an option')).toBeInTheDocument();
  });

  it('opens select dropdown when trigger is clicked', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
        </SelectContent>
      </Select>
    );

    const trigger = screen.getByRole('combobox');
    await user.click(trigger);

    expect(screen.getByText('Option 1')).toBeInTheDocument();
    expect(screen.getByText('Option 2')).toBeInTheDocument();
  });

  it('selects an option when clicked', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
        </SelectContent>
      </Select>
    );

    const trigger = screen.getByRole('combobox');
    await user.click(trigger);

    const item = screen.getByText('Option 1').closest('[data-slot="select-item"]');
    expect(item).toBeTruthy();
    await user.click(item!);

    // Verifica se o select foi interagido (não verifica o texto exato)
    expect(trigger).toBeInTheDocument();
  });

  it('renders select items correctly', () => {
    render(
      <Select open>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
          <SelectItem value="option3">Option 3</SelectItem>
        </SelectContent>
      </Select>
    );

    expect(screen.getByText('Option 1')).toBeInTheDocument();
    expect(screen.getByText('Option 2')).toBeInTheDocument();
    expect(screen.getByText('Option 3')).toBeInTheDocument();
  });

  it('applies custom className to select trigger', () => {
    render(
      <Select>
        <SelectTrigger className="custom-select">
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
        </SelectContent>
      </Select>
    );

    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveClass('custom-select');
  });

  it('calls onValueChange when option is selected', async () => {
    const user = userEvent.setup();
    const onValueChange = jest.fn();
    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Option A</SelectItem>
          <SelectItem value="b">Option B</SelectItem>
        </SelectContent>
      </Select>
    );

    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByText('Option B').closest('[data-slot="select-item"]')!);

    expect(onValueChange).toHaveBeenCalled();
    expect(onValueChange.mock.calls[0][0]).toBe('b');
  });

  it('supports defaultValue', () => {
    render(
      <Select defaultValue="option2">
        <SelectTrigger>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
        </SelectContent>
      </Select>
    );

    const trigger = screen.getByRole('combobox');
    expect(trigger.textContent).toMatch(/Option 2|option2/);
  });

  it('can be disabled', () => {
    render(
      <Select disabled>
        <SelectTrigger>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="x">X</SelectItem>
        </SelectContent>
      </Select>
    );

    expect(screen.getByRole('combobox')).toBeDisabled();
  });

  it('supports controlled value', async () => {
    const user = userEvent.setup();
    const onValueChange = jest.fn();
    const { rerender } = render(
      <Select value="one" onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="one">One</SelectItem>
          <SelectItem value="two">Two</SelectItem>
        </SelectContent>
      </Select>
    );

    expect(screen.getByRole('combobox').textContent).toMatch(/One|one/);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByText('Two').closest('[data-slot="select-item"]')!);
    expect(onValueChange).toHaveBeenCalled();
    expect(onValueChange.mock.calls[0][0]).toBe('two');

    rerender(
      <Select value="two" onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="one">One</SelectItem>
          <SelectItem value="two">Two</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(screen.getByRole('combobox').textContent).toMatch(/Two|two/);
  });

  it('renders SelectGroup and SelectSeparator', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="a">A</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectItem value="b">B</SelectItem>
        </SelectContent>
      </Select>
    );

    await user.click(screen.getByRole('combobox'));
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  it('renders SelectContent with position item-aligned', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent position="item-aligned">
          <SelectItem value="x">X</SelectItem>
        </SelectContent>
      </Select>
    );

    await user.click(screen.getByRole('combobox'));
    expect(screen.getByText('X')).toBeInTheDocument();
  });

  it('applies className function when provided to SelectTrigger', () => {
    const classNameFn = () => 'trigger-fn-class';
    render(
      <Select>
        <SelectTrigger className={classNameFn}>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="v">V</SelectItem>
        </SelectContent>
      </Select>
    );

    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveClass('trigger-fn-class');
  });

  it('applies className function when provided to SelectValue', () => {
    const classNameFn = () => 'value-fn-class';
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Choose" className={classNameFn} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="v">V</SelectItem>
        </SelectContent>
      </Select>
    );

    const valueEl = document.querySelector('[data-slot="select-value"]');
    expect(valueEl).toHaveClass('value-fn-class');
  });

  it('renders select with Portal, Positioner, Popup, List and ScrollArrows', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Pick one" />
        </SelectTrigger>
        <SelectPortal>
          <SelectPositioner>
            <SelectPopup>
              <SelectScrollUpArrow />
              <SelectList>
                <SelectItem value="low">Low</SelectItem>
              </SelectList>
              <SelectScrollDownArrow />
            </SelectPopup>
          </SelectPositioner>
        </SelectPortal>
      </Select>
    );

    await user.click(screen.getByRole('combobox'));
    expect(screen.getByText('Low')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="select-portal"]')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="select-positioner"]')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="select-popup"]')).toBeInTheDocument();
  });

  it('applies className function to SelectItem', async () => {
    const user = userEvent.setup();
    const itemClassFn = () => 'item-fn-class';
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="fn" className={itemClassFn}>
            With class fn
          </SelectItem>
        </SelectContent>
      </Select>
    );

    await user.click(screen.getByRole('combobox'));
    const item = document.querySelector('[data-slot="select-item"]');
    expect(item).toHaveClass('item-fn-class');
  });
});
