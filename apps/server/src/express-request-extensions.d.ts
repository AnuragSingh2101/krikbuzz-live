declare module "express" {
  interface Request {
    user?: {
      id: string;
      name: string | null;
      email: string;
      role: "FAN" | "ADMIN";
    };
  }
}
