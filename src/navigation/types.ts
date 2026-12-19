import type { NavigatorScreenParams } from '@react-navigation/native';


export type RootStackParamList = {
  Landing: undefined;
  ListingDetail: undefined;
  ItemDetail: {
    item: {
      title?: string;
      author?: string;
      price?: string;
      image?: string;
      category?: string;
      details?: string[];
      lenderName?: string;
      lenderId?: string;
      lenderVerified?: boolean;
      availableFrom?: string;
      availableTo?: string;
      description?: string;
      photos?: string[];
      affiliation?: string;
      lenderYear?: string;
      lenderRating?: string;
      [key: string]: any;
    };
  };

  Login: { sessionExpired?: boolean } | undefined;
  Register: undefined;
  VerifyIdentity: undefined;
  LenderProfile:
    | {
        lenderId: string;
        fallbackProfile?: {
          fullName?: string;
          affiliation?: string;
          photoUrl?: string;
        };
      }
    | undefined;
  MyListings: undefined;
  EditListing: { listing: import('../features/listings/services/listingsService').ManagedListing };
  AccountSettings: undefined;
  EditProfile: undefined;
  ChangePassword: undefined;
  ChangeEmail: undefined;
  NotificationPreferences: undefined;
  DeactivateAccount: undefined;

  // Sprint 3
  OrderDetail: { orderId: string; role?: 'Borrower' | 'Lender' };
  HandoverCode: { orderId: string; mode: 'show' | 'enter' };
  ReturnCode: { orderId: string; mode: 'show' | 'enter' };
  ReportDamage: { orderId: string; returnCode?: string };
  AdminCase: { caseId: string };

  // Sprint 4
  Notifications: undefined;
  ReviewForm: { orderId: string };

  // Sprint 5
  ChatThread: {
    conversationId?: string;
    recipientId?: string;
    recipientName?: string;
    recipientAffiliation?: string;
    recipientAvatar?: string;
    listingId?: string;
    orderId?: string;
    listingTitle?: string;
  };
  DisputeResponse: { orderId: string };

  // Sprint 6
  PastOrders: { role?: 'Borrower' | 'Lender' } | undefined;
  AllReviews: { role?: 'Borrower' | 'Lender' } | undefined;

  SignUpMessage: undefined;

  VerifyEmail:
    | {
        email?: string;
        uid?: string;
        token?: string;
      }
    | undefined;

  EmailVerified: undefined;

  ForgotPassword: undefined;
  NewPassword: { uid?: string; token?: string; preValidated?: boolean } | undefined;
  PasswordResetSent: { email?: string } | undefined;

  Terms: undefined;
  Privacy: undefined;

  AccountSuspended: undefined;

  Tabs: NavigatorScreenParams<TabParamList> | undefined;

  Gallery: undefined;
};

export type TabParamList = {
  Home: undefined;
  Search: undefined;
  AddItem: undefined;
  Chat: undefined;
  Profile: { initialRole?: 'Borrower' | 'Lender' } | undefined;
};

export interface PublicUser {
  id: string;
  fullName: string;
  verified: boolean;
}
