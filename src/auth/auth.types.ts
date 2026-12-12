export interface AccessTokenPayload {
  sub: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  user: AccessTokenPayload;
}
