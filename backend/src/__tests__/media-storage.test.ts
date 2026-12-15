const mockSend = jest.fn().mockResolvedValue({});

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({ send: mockSend })),
  PutObjectCommand: jest.fn().mockImplementation((input) => ({ input })),
  DeleteObjectCommand: jest.fn().mockImplementation((input) => ({ input })),
}));

let storage: typeof import('../config/media-storage');

describe('Neon media storage', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/corepress_test';
    process.env.JWT_SECRET = 'test-secret-value-that-is-long-enough-123456';
    process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
    process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
    process.env.AWS_ENDPOINT_URL_S3 = 'https://storage.example.test';
    process.env.AWS_REGION = 'us-east-2';
    storage = await import('../config/media-storage');
  });

  beforeEach(() => {
    mockSend.mockClear();
  });

  it('uploads to the public bucket with a stable URL and cache headers', async () => {
    const bytes = Buffer.from('test media');
    const asset = await storage.uploadToNeonStorage(bytes, 'application/pdf');

    expect(asset.url).toMatch(
      /^https:\/\/storage\.example\.test\/corepress\/media\/[0-9a-f-]+$/
    );
    expect(asset.publicId).toMatch(/^neon:media\/[0-9a-f-]+$/);
    expect(asset.bytes).toBe(bytes.length);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          Bucket: 'corepress',
          ContentType: 'application/pdf',
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      })
    );
  });

  it('deletes Neon assets by their stored object key', async () => {
    await storage.deleteStoredAsset('neon:media/test-key', 'neon');

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        input: {
          Bucket: 'corepress',
          Key: 'media/test-key',
        },
      })
    );
  });

  it('selects Neon storage when Cloudinary is not configured', () => {
    expect(storage.getMediaStorageProvider()).toBe('neon');
  });
});
