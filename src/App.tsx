import React, { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Flame,
  Heart,
  LogIn,
  LogOut,
  Plus,
  Search,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Upload,
  X,
} from 'lucide-react';
import './App.css';
import { CATEGORIES, INITIAL_VIDEOS } from './data/videos';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { SortOption, VideoItem } from './types';

type NavTab = 'home' | 'videos' | 'categories' | 'favorites' | 'history' | 'subscriptions' | 'admin';

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function getLikePercent(likes: number, dislikes: number): number {
  const total = likes + dislikes;
  if (total === 0) return 100;
  return Math.round((likes / total) * 100);
}

export default function App() {
  const [videos, setVideos] = useState<VideoItem[]>(INITIAL_VIDEOS);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('trending');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('cs_favorites') || '[]');
    } catch {
      return [];
    }
  });

  const [likedIds, setLikedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('cs_likes') || '[]');
    } catch {
      return [];
    }
  });

  const [dislikedIds, setDislikedIds] = useState<string[]>([]);
  const [subscriptions, setSubscriptions] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('cs_subs') || '[]');
    } catch {
      return [];
    }
  });

  const [historyIds, setHistoryIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('cs_history') || '[]');
    } catch {
      return [];
    }
  });

  const [commentText, setCommentText] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [videoStatuses, setVideoStatuses] = useState<
    Record<string, 'approved' | 'pending' | 'rejected'>
  >({});
  const [adminFilter, setAdminFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('4K Ultra HD');
  const [uploadUrl, setUploadUrl] = useState(
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
  );
  const [uploadVideoFile, setUploadVideoFile] = useState<File | null>(null);
  const [uploadThumb, setUploadThumb] = useState(
    'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80'
  );
  const [uploadThumbFile, setUploadThumbFile] = useState<File | null>(null);
  const [uploadDesc, setUploadDesc] = useState('');

  useEffect(() => {
    localStorage.setItem('cs_favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        setShowAuthModal(false);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    localStorage.setItem('cs_likes', JSON.stringify(likedIds));
  }, [likedIds]);

  useEffect(() => {
    localStorage.setItem('cs_subs', JSON.stringify(subscriptions));
  }, [subscriptions]);

  useEffect(() => {
    localStorage.setItem('cs_history', JSON.stringify(historyIds));
  }, [historyIds]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const openVideo = (id: string) => {
    setActiveVideoId(id);
    setHistoryIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 30));
    setVideos((prev) =>
      prev.map((v) => (v.id === id ? { ...v, views: v.views + 1 } : v))
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Removed from Favorites' : 'Added to Favorites');
      return exists ? prev.filter((x) => x !== id) : [id, ...prev];
    });
  };

  const toggleLike = (id: string) => {
    setDislikedIds((prev) => prev.filter((x) => x !== id));
    setLikedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleDislike = (id: string) => {
    setLikedIds((prev) => prev.filter((x) => x !== id));
    setDislikedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSubscribe = (creator: string) => {
    setSubscriptions((prev) => {
      const exists = prev.includes(creator);
      showToast(exists ? `Unsubscribed from ${creator}` : `Subscribed to ${creator}`);
      return exists ? prev.filter((x) => x !== creator) : [...prev, creator];
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !activeVideoId) return;
    const newComment = {
      id: `c_${Date.now()}`,
      author: 'You',
      text: commentText.trim(),
      createdAt: 'Just now',
      likes: 0,
    };
    setVideos((prev) =>
      prev.map((v) =>
        v.id === activeVideoId
          ? { ...v, comments: [newComment, ...v.comments] }
          : v
      )
    );
    setCommentText('');
  };

  const handleUploadClick = () => {
    if (!user) {
      setAuthMode('login');
      setAuthError(null);
      setShowAuthModal(true);
      showToast('Please log in or create an account to upload videos');
      return;
    }
    setShowUploadModal(true);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setAuthError('Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
      return;
    }
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        showToast('Verification email sent! Check your inbox to verify your account.');
        setShowAuthModal(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) throw error;
        showToast('Signed in successfully');
        setShowAuthModal(false);
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (!supabase) {
      setAuthError('Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
      return;
    }
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) setAuthError(error.message);
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    showToast('Signed out');
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim() || !user) return;

    let finalVideoUrl = uploadVideoFile
      ? URL.createObjectURL(uploadVideoFile)
      : uploadUrl;
    let finalThumbUrl = uploadThumbFile
      ? URL.createObjectURL(uploadThumbFile)
      : uploadThumb;

    if (uploadVideoFile && supabase) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (token) {
          const formData = new FormData();
          formData.append('video', uploadVideoFile);
          if (uploadThumbFile) formData.append('thumbnail', uploadThumbFile);

          const res = await fetch('/api/upload', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });
          if (res.ok) {
            const uploaded = (await res.json()) as {
              videoUrl: string;
              thumbnailUrl?: string | null;
            };
            finalVideoUrl = uploaded.videoUrl;
            if (uploaded.thumbnailUrl) finalThumbUrl = uploaded.thumbnailUrl;
          }
        }
      } catch {
        // Fallback to local object URL in local dev without Pages Functions
      }
    }

    if (supabase) {
      await supabase.from('videos').insert({
        user_id: user.id,
        title: uploadTitle.trim(),
        description: uploadDesc || 'Uploaded via CrimsonHub Studio.',
        category: uploadCategory,
        tags: ['new', uploadCategory.toLowerCase()],
        playback_url: finalVideoUrl,
        thumbnail_url: finalThumbUrl,
        status: 'pending',
      });
    }

    const newVideo: VideoItem = {
      id: `v_${Date.now()}`,
      title: uploadTitle.trim(),
      creator: user.email?.split('@')[0] ?? 'YourChannel',
      creatorAvatar: (user.email?.[0] ?? 'Y').toUpperCase(),
      subscribers: '1',
      views: 1,
      likes: 1,
      dislikes: 0,
      duration: '01:30',
      uploadedAt: 'Just now',
      category: uploadCategory,
      tags: ['new', uploadCategory.toLowerCase()],
      thumbnail: finalThumbUrl,
      videoUrl: finalVideoUrl,
      quality: '4K',
      description: uploadDesc || 'Uploaded via CrimsonHub Studio.',
      comments: [],
    };
    setVideos((prev) => [newVideo, ...prev]);
    setShowUploadModal(false);
    setUploadTitle('');
    setUploadDesc('');
    setUploadVideoFile(null);
    setUploadThumbFile(null);
    setActiveVideoId(newVideo.id);
    showToast('Video published!');
  };

  const filteredVideos = useMemo(() => {
    let list = [...videos];

    if (activeTab === 'favorites') {
      list = list.filter((v) => favorites.includes(v.id));
    } else if (activeTab === 'history') {
      list = historyIds
        .map((id) => list.find((v) => v.id === id))
        .filter((v): v is VideoItem => Boolean(v));
    } else if (activeTab === 'subscriptions') {
      list = list.filter((v) => subscriptions.includes(v.creator));
    }

    if (selectedCategory !== 'All' && selectedCategory !== 'Trending') {
      list = list.filter((v) => v.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.creator.toLowerCase().includes(q) ||
          v.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (activeTab !== 'history') {
      if (sortBy === 'most_viewed') {
        list.sort((a, b) => b.views - a.views);
      } else if (sortBy === 'top_rated') {
        list.sort((a, b) => b.likes - a.likes);
      } else if (sortBy === 'trending') {
        list.sort((a, b) => b.views + b.likes * 10 - (a.views + a.likes * 10));
      }
    }

    return list;
  }, [
    videos,
    activeTab,
    favorites,
    historyIds,
    subscriptions,
    selectedCategory,
    searchQuery,
    sortBy,
  ]);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeVideoId) || null,
    [videos, activeVideoId]
  );

  const upNextVideos = useMemo(
    () => videos.filter((v) => v.id !== activeVideoId).slice(0, 6),
    [videos, activeVideoId]
  );

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'videos', label: 'Videos' },
    { id: 'categories', label: 'Categories' },
    { id: 'subscriptions', label: 'Channels' },
    { id: 'favorites', label: `Favorites (${favorites.length})` },
    { id: 'history', label: 'History' },
    { id: 'admin', label: 'Admin' },
  ];

  return (
    <div className="app-shell">
      {/* Primary Top Header */}
      <header className="top-header">
        <div className="header-left">
          <div
            className="hub-logo"
            onClick={() => {
              setActiveVideoId(null);
              setActiveTab('home');
              setSelectedCategory('All');
            }}
          >
            <span className="hub-logo-white">Crimson</span>
            <span className="hub-logo-box">Hub</span>
          </div>
        </div>

        <form
          className="header-search"
          onSubmit={(e) => {
            e.preventDefault();
            setActiveVideoId(null);
          }}
        >
          <input
            type="text"
            placeholder="Search videos, channels, tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" aria-label="Search">
            <Search size={18} />
          </button>
        </form>

        <div className="header-actions">
          <button className="btn-outline" onClick={handleUploadClick}>
            <Upload size={15} />
            <span>Upload</span>
          </button>
          <button
            className="btn-red hide-mobile"
            onClick={() => showToast('Premium 4K mode active')}
          >
            <span>Premium</span>
          </button>
          {user ? (
            <button
              className="btn-outline hide-mobile"
              onClick={handleSignOut}
              title={user.email ?? 'Signed in'}
            >
              <LogOut size={15} />
              <span>{user.email?.split('@')[0] ?? 'Account'}</span>
            </button>
          ) : (
            <button
              className="btn-outline hide-mobile"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
                setShowAuthModal(true);
              }}
            >
              <LogIn size={15} />
              <span>Log In</span>
            </button>
          )}
        </div>
      </header>

      {/* Secondary Horizontal Navigation */}
      <nav className="sub-nav">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`sub-nav-item ${
              activeTab === item.id && !activeVideoId ? 'active' : ''
            }`}
            onClick={() => {
              setActiveVideoId(null);
              setActiveTab(item.id);
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Page Container */}
      <main className="page-container">
        {activeVideo ? (
          <div className="watch-layout">
            <div>
              <div className="player-box">
                <video
                  key={activeVideo.id}
                  src={activeVideo.videoUrl}
                  poster={activeVideo.thumbnail}
                  controls
                  autoPlay
                  playsInline
                />
              </div>

              <h1 className="watch-title">{activeVideo.title}</h1>

              <div className="watch-actions-bar">
                <div className="creator-row">
                  <div className="avatar">{activeVideo.creatorAvatar}</div>
                  <div>
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                      {activeVideo.creator}
                      <CheckCircle2 size={14} color="var(--accent-red)" />
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#888' }}>
                      {activeVideo.subscribers} subscribers
                    </div>
                  </div>
                  <button
                    className={
                      subscriptions.includes(activeVideo.creator)
                        ? 'btn-outline'
                        : 'btn-red'
                    }
                    onClick={() => toggleSubscribe(activeVideo.creator)}
                  >
                    {subscriptions.includes(activeVideo.creator)
                      ? 'Subscribed'
                      : 'Subscribe'}
                  </button>
                </div>

                <div className="action-pills">
                  <button
                    className={`action-pill ${
                      likedIds.includes(activeVideo.id) ? 'active' : ''
                    }`}
                    onClick={() => toggleLike(activeVideo.id)}
                  >
                    <ThumbsUp size={15} />
                    <span>
                      {formatViews(
                        activeVideo.likes +
                          (likedIds.includes(activeVideo.id) ? 1 : 0)
                      )}
                    </span>
                  </button>
                  <button
                    className={`action-pill ${
                      dislikedIds.includes(activeVideo.id) ? 'active' : ''
                    }`}
                    onClick={() => toggleDislike(activeVideo.id)}
                  >
                    <ThumbsDown size={15} />
                  </button>
                  <button
                    className={`action-pill ${
                      favorites.includes(activeVideo.id) ? 'active' : ''
                    }`}
                    onClick={() => toggleFavorite(activeVideo.id)}
                  >
                    <Heart size={15} />
                    <span>Favorite</span>
                  </button>
                  <button
                    className="action-pill"
                    onClick={() => {
                      navigator.clipboard?.writeText(window.location.href);
                      showToast('Link copied to clipboard');
                    }}
                  >
                    <Share2 size={15} />
                    <span>Share</span>
                  </button>
                </div>
              </div>

              <div className="description-box">
                <div style={{ fontWeight: 700, color: '#fff', marginBottom: 6 }}>
                  {formatViews(activeVideo.views)} views • {activeVideo.uploadedAt} •{' '}
                  <span style={{ color: 'var(--accent-red)' }}>
                    {getLikePercent(activeVideo.likes, activeVideo.dislikes)}% Liked
                  </span>
                </div>
                <p>{activeVideo.description}</p>
                <div className="tag-list">
                  {activeVideo.tags.map((tag) => (
                    <span key={tag} className="tag-chip">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <section className="comments-section">
                <h3>Comments ({activeVideo.comments.length})</h3>
                <form className="comment-form" onSubmit={handleAddComment}>
                  <input
                    type="text"
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <button type="submit" className="btn-red">
                    Post
                  </button>
                </form>

                {activeVideo.comments.length === 0 ? (
                  <p style={{ color: '#777', fontSize: '0.9rem' }}>
                    No comments yet. Be the first to comment!
                  </p>
                ) : (
                  activeVideo.comments.map((c) => (
                    <div key={c.id} className="comment-item">
                      <div className="avatar" style={{ width: 32, height: 32 }}>
                        {c.author.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                          {c.author}{' '}
                          <span style={{ color: '#777', fontWeight: 400 }}>
                            • {c.createdAt}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.92rem', marginTop: 2 }}>{c.text}</div>
                      </div>
                    </div>
                  ))
                )}
              </section>
            </div>

            <div>
              <h3 style={{ marginBottom: 12 }}>Recommended Videos</h3>
              <div className="up-next-list">
                {upNextVideos.map((v) => (
                  <div
                    key={v.id}
                    className="up-next-card"
                    onClick={() => openVideo(v.id)}
                  >
                    <div className="up-next-thumb">
                      <img src={v.thumbnail} alt={v.title} loading="lazy" />
                      <span className="badge-time">{v.duration}</span>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="tube-title" style={{ fontSize: '0.85rem' }}>
                        {v.title}
                      </div>
                      <div className="tube-creator" style={{ fontSize: '0.76rem' }}>
                        {v.creator}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#777', marginTop: 2 }}>
                        {formatViews(v.views)} views •{' '}
                        {getLikePercent(v.likes, v.dislikes)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : activeTab === 'admin' ? (
          <div style={{ padding: '16px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ margin: 0 }}>Admin Moderation Panel</h2>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                {user ? `Signed in as ${user.email}` : 'Demo Admin View (Sign in for Supabase sync)'}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 12,
                marginBottom: 20,
              }}
            >
              {[
                { label: 'Total Videos', value: videos.length },
                {
                  label: 'Approved',
                  value: videos.filter((v) => (videoStatuses[v.id] ?? 'approved') === 'approved').length,
                },
                {
                  label: 'Pending',
                  value: videos.filter((v) => (videoStatuses[v.id] ?? 'approved') === 'pending').length,
                },
                {
                  label: 'Rejected',
                  value: videos.filter((v) => (videoStatuses[v.id] ?? 'approved') === 'rejected').length,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 6,
                    padding: '14px 16px',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{stat.label}</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 4 }}>{stat.value}</div>
                </div>
              ))}
            </div>

            <div className="category-strip" style={{ marginBottom: 16 }}>
              {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                <button
                  key={status}
                  className={`cat-chip ${adminFilter === status ? 'active' : ''}`}
                  onClick={() => setAdminFilter(status)}
                >
                  {status.toUpperCase()}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {videos
                .filter((v) => {
                  const st = videoStatuses[v.id] ?? 'approved';
                  return adminFilter === 'all' ? true : st === adminFilter;
                })
                .map((v) => {
                  const status = videoStatuses[v.id] ?? 'approved';
                  return (
                    <div
                      key={v.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 6,
                        padding: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                        <img
                          src={v.thumbnail}
                          alt={v.title}
                          style={{ width: 96, height: 54, objectFit: 'cover', borderRadius: 4 }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{v.title}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {v.creator} • {v.category} • {formatViews(v.views)} views
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: 4,
                            background:
                              status === 'approved'
                                ? 'rgba(34,197,94,0.18)'
                                : status === 'pending'
                                ? 'rgba(234,179,8,0.18)'
                                : 'rgba(229,9,20,0.2)',
                            color:
                              status === 'approved'
                                ? '#4ade80'
                                : status === 'pending'
                                ? '#facc15'
                                : '#ff6b6b',
                          }}
                        >
                          {status.toUpperCase()}
                        </span>
                        <button
                          className="btn-outline"
                          onClick={() => {
                            setVideoStatuses((prev) => ({ ...prev, [v.id]: 'approved' }));
                            showToast(`Approved "${v.title}"`);
                          }}
                        >
                          Approve
                        </button>
                        <button
                          className="btn-outline"
                          onClick={() => {
                            setVideoStatuses((prev) => ({ ...prev, [v.id]: 'rejected' }));
                            showToast(`Rejected "${v.title}"`);
                          }}
                        >
                          Reject
                        </button>
                        <button
                          className="btn-red"
                          onClick={() => {
                            setVideos((prev) => prev.filter((item) => item.id !== v.id));
                            showToast(`Deleted "${v.title}"`);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        ) : (
          <>
            <div className="category-strip">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`cat-chip ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="section-bar">
              <h2 className="section-title">
                <Flame size={20} color="var(--accent-red)" />
                <span style={{ textTransform: 'capitalize' }}>
                  {activeTab === 'home' ? 'Hot Videos Worldwide' : activeTab}
                </span>
              </h2>

              <select
                className="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
              >
                <option value="trending">Most Popular</option>
                <option value="most_viewed">Most Viewed</option>
                <option value="top_rated">Top Rated</option>
                <option value="newest">Most Recent</option>
              </select>
            </div>

            {filteredVideos.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: '#777' }}>
                No videos found matching your current filter.
              </div>
            ) : (
              <div className="tube-grid">
                {filteredVideos.map((video) => (
                  <article
                    key={video.id}
                    className="tube-card"
                    onClick={() => openVideo(video.id)}
                  >
                    <div className="tube-thumb">
                      <img src={video.thumbnail} alt={video.title} loading="lazy" />
                      <span className="badge-hd">{video.quality}</span>
                      <span className="badge-time">{video.duration}</span>
                    </div>
                    <div className="tube-meta">
                      <h3 className="tube-title">{video.title}</h3>
                      <div className="tube-sub">
                        <span className="tube-creator">
                          {video.creator}
                          <CheckCircle2 size={12} color="var(--accent-red)" />
                        </span>
                        <span className="tube-rating">
                          <ThumbsUp size={12} color="var(--accent-red)" />
                          {getLikePercent(video.likes, video.dislikes)}%
                        </span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#777', marginTop: 2 }}>
                        {formatViews(video.views)} views • {video.uploadedAt}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-col">
            <h4>Information</h4>
            <ul>
              <li>Terms &amp; Conditions</li>
              <li>Privacy Policy</li>
              <li>DMCA / Copyright</li>
              <li>Content Moderation</li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Work With Us</h4>
            <ul>
              <li>Creator Program</li>
              <li>Advertise</li>
              <li>API &amp; Embeds</li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Support</h4>
            <ul>
              <li>Help Center</li>
              <li>Trust &amp; Safety</li>
              <li>Contact Us</li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>CrimsonHub</h4>
            <p style={{ lineHeight: 1.5 }}>
              High-speed adaptive video streaming platform in a sleek red &amp; black
              architecture.
            </p>
          </div>
        </div>
      </footer>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="modal-backdrop" onClick={() => setShowUploadModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Plus size={20} color="var(--accent-red)" />
                Upload Video
              </h2>
              <button onClick={() => setShowUploadModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit}>
              <div className="form-group">
                <label>Video Title</label>
                <input
                  type="text"
                  required
                  placeholder="Enter video title..."
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Category</label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                >
                  {CATEGORIES.filter((c) => c !== 'All' && c !== 'Trending').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Upload Video File (MP4, WebM, MOV)</label>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setUploadVideoFile(file);
                    if (file && !uploadTitle.trim()) {
                      setUploadTitle(file.name.replace(/\.[^/.]+$/, ''));
                    }
                  }}
                />
                {uploadVideoFile && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--accent-red)' }}>
                    Selected: {uploadVideoFile.name} ({(uploadVideoFile.size / (1024 * 1024)).toFixed(1)} MB)
                  </span>
                )}
              </div>
              <div className="form-group">
                <label>Or Video Stream URL (optional if file selected)</label>
                <input
                  type="url"
                  required={!uploadVideoFile}
                  value={uploadUrl}
                  onChange={(e) => setUploadUrl(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Upload Thumbnail Image (optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setUploadThumbFile(file);
                  }}
                />
              </div>
              <div className="form-group">
                <label>Or Thumbnail URL</label>
                <input
                  type="url"
                  required={!uploadThumbFile}
                  value={uploadThumb}
                  onChange={(e) => setUploadThumb(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  rows={3}
                  placeholder="Describe your video..."
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-red" style={{ width: '100%', justifyContent: 'center', padding: '10px' }}>
                Publish Video
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Auth Modal (Email Verification & Google OAuth) */}
      {showAuthModal && (
        <div className="modal-backdrop" onClick={() => setShowAuthModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{authMode === 'login' ? 'Log In to CrimsonHub' : 'Create Account'}</h2>
              <button onClick={() => setShowAuthModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {!isSupabaseConfigured && (
                <div
                  style={{
                    background: 'rgba(229, 9, 20, 0.12)',
                    border: '1px solid var(--accent-red)',
                    padding: '10px 12px',
                    borderRadius: '4px',
                    fontSize: '0.82rem',
                    marginBottom: '12px',
                  }}
                >
                  Supabase keys not set yet. Add <code>VITE_SUPABASE_URL</code> and{' '}
                  <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code>.
                </div>
              )}

              <button
                type="button"
                className="btn-outline"
                style={{ width: '100%', justifyContent: 'center', marginBottom: '12px' }}
                onClick={handleGoogleAuth}
              >
                <span>Continue with Google</span>
              </button>

              <div
                style={{
                  textAlign: 'center',
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  marginBottom: '12px',
                }}
              >
                or use email
              </div>

              <form onSubmit={handleEmailAuth}>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                  />
                </div>
                {authError && (
                  <div
                    style={{
                      color: '#ff6b6b',
                      fontSize: '0.82rem',
                      marginBottom: '10px',
                    }}
                  >
                    {authError}
                  </div>
                )}
                <button
                  type="submit"
                  className="btn-red"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={authLoading}
                >
                  {authLoading
                    ? 'Please wait...'
                    : authMode === 'login'
                    ? 'Log In'
                    : 'Create Account (Email Verification)'}
                </button>
              </form>

              <div
                style={{
                  marginTop: '14px',
                  textAlign: 'center',
                  fontSize: '0.84rem',
                  color: 'var(--text-muted)',
                }}
              >
                {authMode === 'login' ? (
                  <>
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-red)',
                        cursor: 'pointer',
                        fontWeight: 700,
                      }}
                      onClick={() => {
                        setAuthMode('signup');
                        setAuthError(null);
                      }}
                    >
                      Create Account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-red)',
                        cursor: 'pointer',
                        fontWeight: 700,
                      }}
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError(null);
                      }}
                    >
                      Log In
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: 'var(--accent-red)',
            color: '#fff',
            padding: '10px 18px',
            borderRadius: '4px',
            fontWeight: 700,
            fontSize: '0.88rem',
            zIndex: 200,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
