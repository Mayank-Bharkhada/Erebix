// MEMBERSHIP TYPES FILE

/*----------------------------------
- TYPES
----------------------------------*/

export type MembershipView = {
  id: string;
  orgId: string;
  userId: string;
  role: "owner" | "admin" | "member" | "viewer";
  status: "active" | "inactive";
  permissions: string[];
  createdAt?: Date;
  updatedAt?: Date;
};

export type AddMemberInput = {
  userId: string;
  role: "owner" | "admin" | "member" | "viewer";
};
