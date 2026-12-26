import { Text as Span } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FoodCard } from './FoodCard';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/ui/VenueImage', () => ({ VenueImage: () => null }));

test('FoodCard renders full-top rectangular image, tag, badge, optional description, and action', async () => {
  const onOpen = jest.fn();
  const view = await render(
    <FoodCard
      cardTestID="dish-card"
      imageTestID="dish-image"
      photo={{ url: 'https://example.com/jollof.jpg' }}
      name="Jollof & chicken"
      description="Smoky party jollof"
      tag={{ label: 'Popular', tone: 'star' }}
      badge={<Span>2</Span>}
      dim={false}
      onOpen={onOpen}
      openLabel="Jollof & chicken"
      price={<Span>GH₵65</Span>}
      action={<Span>Add</Span>}
    />,
  );

  expect(screen.getByTestId('dish-card')).toBeTruthy();
  expect(screen.getByTestId('dish-image')).toBeTruthy();
  expect(screen.getByText('Popular')).toBeTruthy();
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.getByText('Jollof & chicken')).toBeTruthy();
  expect(screen.getByText('Smoky party jollof')).toBeTruthy();
  expect(screen.getByText('GH₵65')).toBeTruthy();
  expect(screen.getByText('Add')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Jollof & chicken' }));
  expect(onOpen).toHaveBeenCalledTimes(1);
  view.unmount();
});
