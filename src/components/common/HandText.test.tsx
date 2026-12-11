import { render } from '@testing-library/react';
import { HandText } from './HandText';

describe('HandText', () => {
  it('keeps a fraction with its number, so RTL cannot split "1½"', () => {
    const { container } = render(<HandText text={'239½ ק"ג, ½ ליטר'} />);
    const numbers = [...container.querySelectorAll('bdi')].map((el) => el.textContent);
    expect(numbers).toEqual(['239½', '½']);
  });
});
