import {
  guessDishNameFromFilename,
  removeQueuedPhoto,
  type UploadedDishPhoto,
} from './dishPhotoQueue';

describe('dishPhotoQueue', () => {
  it('turns meaningful filenames into clean dish names and ignores camera/generic filenames', () => {
    expect(guessDishNameFromFilename('jollof-chicken.jpg')).toBe('Jollof Chicken');
    expect(guessDishNameFromFilename('grilled_tilapia_special.PNG')).toBe(
      'Grilled Tilapia Special',
    );
    expect(guessDishNameFromFilename('IMG_4821.JPG')).toBe('');
    expect(guessDishNameFromFilename('PXL_20261226_120311.jpg')).toBe('');
    expect(guessDishNameFromFilename('DSC00412.jpeg')).toBe('');
    expect(guessDishNameFromFilename('WhatsApp Image 2026-12-26 at 12.00.01.jpeg')).toBe('');
    expect(guessDishNameFromFilename('Screenshot 2026-12-26.png')).toBe('');
    expect(guessDishNameFromFilename('photo.jpg')).toBe('');
    expect(guessDishNameFromFilename('image_1.webp')).toBe('');
  });

  it('removes a queued photo and keeps the active index in bounds', () => {
    const photos: UploadedDishPhoto[] = [
      { mediaId: 'm1', previewUrl: 'blob:1', suggestedName: 'Jollof' },
      { mediaId: 'm2', previewUrl: 'blob:2', suggestedName: 'Waakye' },
      { mediaId: 'm3', previewUrl: 'blob:3', suggestedName: 'Sobolo' },
    ];
    expect(removeQueuedPhoto(photos, 0)).toEqual({
      queue: [photos[1], photos[2]],
      nextIndex: 0,
    });
    expect(removeQueuedPhoto(photos, 2)).toEqual({
      queue: [photos[0], photos[1]],
      nextIndex: 1,
    });
    expect(removeQueuedPhoto([photos[0]!], 0)).toEqual({
      queue: [],
      nextIndex: 0,
    });
  });
});
