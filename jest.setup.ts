// The tests never read the private word of this laptop, so it cannot show up in their output.
jest.mock('./content/privateGlyphs', () => ({ privateGlyphs: undefined }));
