export type Drawing = {
  id: string;
  title: string;
  scene_path: string;
  preview_path: string;
  revision: number;
  updated_at: string;
};

export type Placement = {
  id: string;
  post_slug: string;
  anchor_id: string;
  drawing_id: string;
  preview_path: string;
  caption: string;
};

export type PublishedDrawing = {
  id: string;
  postSlug: string;
  anchorId: string;
  src: string;
  caption: string;
  previewPath?: string;
};

export type PublicPublication = {
  id: string;
  post_slug: string;
  anchor_id: string;
  preview_path: string;
  caption: string;
  updated_at: string;
};
