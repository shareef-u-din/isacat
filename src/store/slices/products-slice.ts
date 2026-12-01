import {
  createAsyncThunk,
  createEntityAdapter,
  createSelector,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import type {
  Product,
  ProductInput,
  ProductStatusFilter,
} from "@/features/products/product-schema";
import { productServiceClient } from "@/services/api/product-client";
import type { RootState } from "@/store";

type RequestStatus = "idle" | "loading" | "succeeded" | "failed";
interface ProductsExtraState {
  requestStatus: RequestStatus;
  error: string | null;
}

const productsAdapter = createEntityAdapter<Product>();
const initialState = productsAdapter.getInitialState<ProductsExtraState>({
  requestStatus: "idle",
  error: null,
});

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

export const fetchProducts = createAsyncThunk<
  Product[],
  void,
  { rejectValue: string; state: RootState }
>(
  "products/fetchAll",
  async (_, { rejectWithValue }) => {
    try {
      return await productServiceClient.list();
    } catch (error) {
      return rejectWithValue(messageFromError(error));
    }
  },
  {
    condition: (_, { getState }) =>
      getState().products.requestStatus !== "loading",
  },
);

export const createProduct = createAsyncThunk<
  Product,
  ProductInput,
  { rejectValue: string }
>("products/create", async (input, { rejectWithValue }) => {
  try {
    return await productServiceClient.create(input);
  } catch (error) {
    return rejectWithValue(messageFromError(error));
  }
});

export const updateProduct = createAsyncThunk<
  Product,
  { id: string; input: ProductInput },
  { rejectValue: string }
>("products/update", async ({ id, input }, { rejectWithValue }) => {
  try {
    return await productServiceClient.update(id, input);
  } catch (error) {
    return rejectWithValue(messageFromError(error));
  }
});

export const deleteProduct = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("products/delete", async (id, { rejectWithValue }) => {
  try {
    await productServiceClient.delete(id);
    return id;
  } catch (error) {
    return rejectWithValue(messageFromError(error));
  }
});

const productsSlice = createSlice({
  name: "products",
  initialState,
  reducers: {
    productsErrorDismissed(state) {
      state.error = null;
    },
    productReceived(state, action: PayloadAction<Product>) {
      productsAdapter.upsertOne(state, action.payload);
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.requestStatus = "loading";
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.requestStatus = "succeeded";
        productsAdapter.setAll(state, action.payload);
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        if (action.meta.condition) {
          return;
        }
        state.requestStatus = "failed";
        state.error = action.payload ?? action.error.message ?? "Load failed.";
      })
      .addCase(createProduct.fulfilled, (state, action) => {
        productsAdapter.addOne(state, action.payload);
      })
      .addCase(updateProduct.fulfilled, (state, action) => {
        productsAdapter.upsertOne(state, action.payload);
      })
      .addCase(deleteProduct.fulfilled, (state, action) => {
        productsAdapter.removeOne(state, action.payload);
      });
  },
});

const adapterSelectors = productsAdapter.getSelectors<RootState>(
  (state) => state.products,
);

export const selectAllProducts = adapterSelectors.selectAll;
export const selectProductById = adapterSelectors.selectById;

export const selectFilteredProducts = createSelector(
  [
    selectAllProducts,
    (_state: RootState, search: string) => search,
    (_state: RootState, _search: string, status: ProductStatusFilter) => status,
  ],
  (products, search, status) => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesSearch =
        query.length === 0 ||
        [product.sku, product.name, product.description].some((value) =>
          value.toLowerCase().includes(query),
        );
      return matchesSearch && (status === "all" || product.status === status);
    });
  },
);

export const selectProductsRequestStatus = (state: RootState) =>
  state.products.requestStatus;
export const selectProductsError = (state: RootState) => state.products.error;

export const { productReceived, productsErrorDismissed } =
  productsSlice.actions;
export const productsReducer = productsSlice.reducer;
