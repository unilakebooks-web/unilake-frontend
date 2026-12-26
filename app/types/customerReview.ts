export interface CustomerReview {
  id: string;
  customerName: string;
  description: string;
  videoUrl: string;
  isActive: boolean;
  /** May show on the wait screen of a free preview. Missing (older server) means yes. */
  showOnWaitScreen?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UploadUrlResponse {
  uploadUrl: string;
  key: string;
}
