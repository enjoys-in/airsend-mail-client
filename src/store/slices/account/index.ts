import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { IUser } from "@/lib/types/user.interface";
import { deleteCookie } from "@/lib/utils";
import { instance } from "@/lib/api/api.instance";

export const fetchCurrentUser = createAsyncThunk<IUser>(
  "account/fetchCurrentUser",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await instance.get(`/api/v1/profile`);
      
      if (!data.success) {
        throw new Error(data.message || "Failed to fetch user profile")
      }
      // Only pick declared IUser fields — strip sensitive data (PGP keys, DKIM private, etc.)
      const raw = data.result;
      return {
        mid: raw.mid,
        email: raw.email,
        domain_name: raw.domain_name,
        tenant_name: raw.tenant_name,
        name: raw.name,
        role: raw.role,
        org_role: raw.org_role ?? null,
        permissions: raw.permissions ?? [],
        authz: raw.authz ?? null,
        external_email: raw.external_email ?? null,
        account_origin: raw.account_origin ?? null,
        avatar_url: raw.avatar_url ?? null,
        plan_info: raw.plan_info ?? null,
        hasOrgs: raw.hasOrgs ?? null,
        workspace: raw.workspace ?? null,
      } as IUser;
    } catch (err: any) {
      // 401 is already handled by the axios interceptor (clears cookie + redirects)
      return rejectWithValue({
        message: "Failed to fetch current user",
        status: err?.response?.status ?? 0,
      });
    }
  }
);

export type Account = IUser;
interface EmailAccount {
  domain: string;
  email: string;
  name: string;
  usage: string;
  limit: string;
}

const emailAccounts: EmailAccount[] = [];

interface AccountState {
  currAccount: Account | null;
  accounts: EmailAccount[];
  domains: string[];
  loading: boolean;
  profileLoaded: boolean;
  error: string | null;
  errorStatus: number | null;
}

const initialState: AccountState = {
  currAccount: null,
  accounts: emailAccounts,
  domains: [],
  loading: false,
  profileLoaded: false,
  error: null,
  errorStatus: null,
};

const accountSlice = createSlice({
  name: "account",
  initialState,
  reducers: {
    setCurrAccount: (state, action: PayloadAction<Account>) => {
      state.currAccount = action.payload;
    },
    setMyDomains: (state, action: PayloadAction<string[]>) => {
      state.domains = action.payload;
    },
    setAccounts: (state, action: PayloadAction<EmailAccount[]>) => {
      state.accounts = action.payload;
    },
    updateCurrAccountAvatar: (state, action: PayloadAction<string | null>) => {
      if (state.currAccount) {
        state.currAccount.avatar_url = action.payload;
      }
    },

    setLogout: (state) => {
      state.currAccount = null;
      state.loading = false;
      state.profileLoaded = false;
      state.error = null;
      state.errorStatus = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentUser.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.errorStatus = null;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action: PayloadAction<IUser>) => {
        state.currAccount = action.payload;
        state.loading = false;
        state.profileLoaded = true;
      })
      .addCase(fetchCurrentUser.rejected, (state, action) => {
        state.currAccount = null;
        state.loading = false;
        state.profileLoaded = false;
        const payload = action.payload as { message?: string; status?: number } | string | undefined;
        if (payload && typeof payload === "object") {
          state.error = payload.message ?? "Failed to fetch current user";
          state.errorStatus = payload.status ?? null;
        } else {
          state.error = (payload as string) ?? "Failed to fetch current user";
          state.errorStatus = null;
        }
      });
  },
});

export const { setCurrAccount, setMyDomains, setLogout, setAccounts, updateCurrAccountAvatar } = accountSlice.actions;
export default accountSlice.reducer;
