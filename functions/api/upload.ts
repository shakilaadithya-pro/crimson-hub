interface Env {
  VIDEOS_BUCKET: {
    put: (
      key: string,
      value: ArrayBuffer | ReadableStream | Blob,
      options?: { httpMetadata?: { contentType?: string } }
    ) => Promise<unknown>;
  };
  R2_PUBLIC_URL: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
}

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Verify user session with Supabase
  const userRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: authHeader,
      apikey: env.SUPABASE_ANON_KEY,
    },
  });

  if (!userRes.ok) {
    return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const user = (await userRes.json()) as { id: string };
  const formData = await request.formData();
  const videoFile = formData.get('video') as File | null;
  const thumbFile = formData.get('thumbnail') as File | null;

  if (!videoFile) {
    return new Response(JSON.stringify({ error: 'No video file provided' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const timestamp = Date.now();
  const safeVideoName = videoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const videoKey = `videos/${user.id}/${timestamp}-${safeVideoName}`;

  await env.VIDEOS_BUCKET.put(videoKey, await videoFile.arrayBuffer(), {
    httpMetadata: { contentType: videoFile.type || 'video/mp4' },
  });

  const baseUrl = env.R2_PUBLIC_URL.replace(/\/$/, '');
  const videoUrl = `${baseUrl}/${videoKey}`;
  let thumbnailUrl: string | null = null;

  if (thumbFile) {
    const safeThumbName = thumbFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const thumbKey = `thumbnails/${user.id}/${timestamp}-${safeThumbName}`;
    await env.VIDEOS_BUCKET.put(thumbKey, await thumbFile.arrayBuffer(), {
      httpMetadata: { contentType: thumbFile.type || 'image/jpeg' },
    });
    thumbnailUrl = `${baseUrl}/${thumbKey}`;
  }

  return new Response(JSON.stringify({ videoUrl, thumbnailUrl }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
