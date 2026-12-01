import {
  createAsyncThunk,
  createEntityAdapter,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import type { Bundle, BundleInput } from "@/features/bundles/bundle-schema";
import { bundleServiceClient } from "@/services/api/bundle-client";
import type { RootState } from "@/store";

type RequestStatus = "idle" | "loading" | "succeeded" | "failed";
interface BundlesExtraState {
  requestStatus: RequestStatus;
  error: string | null;
}

const bundlesAdapter = createEntityAdapter<Bundle>();
const initialState = bundlesAdapter.getInitialState<BundlesExtraState>({
  requestStatus: "idle",
  error: null,
});

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

export const fetchBundles = createAsyncThunk<
  Bundle[],
  void,
  { rejectValue: string; state: RootState }
>(
  "bundles/fetchAll",
  async (_, { rejectWithValue }) => {
    try {
      return await bundleServiceClient.list();
    } catch (error) {
      return rejectWithValue(messageFromError(error));
    }
  },
  {
    condition: (_, { getState }) =>
      getState().bundles.requestStatus !== "loading",
  },
);

export const createBundle = createAsyncThunk<
  Bundle,
  BundleInput,
  { rejectValue: string }
>("bundles/create", async (input, { rejectWithValue }) => {
  try {
    return await bundleServiceClient.create(input);
  } catch (error) {
    return rejectWithValue(messageFromError(error));
  }
});

export const updateBundle = createAsyncThunk<
  Bundle,
  { id: string; input: BundleInput },
  { rejectValue: string }
>("bundles/update", async ({ id, input }, { rejectWithValue }) => {
  try {
    return await bundleServiceClient.update(id, input);
  } catch (error) {
    return rejectWithValue(messageFromError(error));
  }
});

export const deleteBundle = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("bundles/delete", async (id, { rejectWithValue }) => {
  try {
    await bundleServiceClient.delete(id);
    return id;
  } catch (error) {
    return rejectWithValue(messageFromError(error));
  }
});

const bundlesSlice = createSlice({
  name: "bundles",
  initialState,
  reducers: {
    bundlesErrorDismissed(state) {
      state.error = null;
    },
    bundleReceived(state, action: PayloadAction<Bundle>) {
      bundlesAdapter.upsertOne(state, action.payload);
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchBundles.pending, (state) => {
        state.requestStatus = "loading";
        state.error = null;
      })
      .addCase(fetchBundles.fulfilled, (state, action) => {
        state.requestStatus = "succeeded";
        bundlesAdapter.setAll(state, action.payload);
      })
      .addCase(fetchBundles.rejected, (state, action) => {
        if (action.meta.condition) {
          return;
        }
        state.requestStatus = "failed";
        state.error = action.payload ?? action.error.message ?? "Load failed.";
      })
      .addCase(createBundle.fulfilled, (state, action) => {
        bundlesAdapter.addOne(state, action.payload);
      })
      .addCase(updateBundle.fulfilled, (state, action) => {
        bundlesAdapter.upsertOne(state, action.payload);
      })
      .addCase(deleteBundle.fulfilled, (state, action) => {
        bundlesAdapter.removeOne(state, action.payload);
      });
  },
});

const adapterSelectors = bundlesAdapter.getSelectors<RootState>(
  (state) => state.bundles,
);

export const selectAllBundles = adapterSelectors.selectAll;
export const selectBundleById = adapterSelectors.selectById;
export const selectBundlesRequestStatus = (state: RootState) =>
  state.bundles.requestStatus;
export const selectBundlesError = (state: RootState) => state.bundles.error;

export const { bundleReceived, bundlesErrorDismissed } = bundlesSlice.actions;
export const bundlesReducer = bundlesSlice.reducer;
