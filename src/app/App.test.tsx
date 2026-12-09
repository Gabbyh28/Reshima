import { render, screen, within } from '@testing-library/react';
import { App } from './App';

describe('App (demo list)', () => {
  it('renders department headings in supermarket order', () => {
    render(<App />);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.slice(0, 3)).toEqual(['ירקות ופירות', 'מוצרי חלב', 'בשר ועוף']);
  });

  it('shows quantities with units and announces item status', () => {
    render(<App />);
    const produce = screen.getByRole('region', { name: 'ירקות ופירות' });
    const rows = within(produce).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('עגבניות');
    expect(rows[0]).toHaveTextContent('1 ק"ג');
    expect(within(produce).getByText('אבוקדו').closest('li')).toHaveTextContent('חסר בחנות');
    // Bought items sink to the bottom of their department.
    expect(rows.at(-1)).toHaveTextContent('מלפפון');
    expect(rows.at(-1)).toHaveTextContent('נקנה');
  });

  it('counts the items left to buy', () => {
    render(<App />);
    expect(screen.getByText('נשארו 11')).toBeInTheDocument();
  });
});
