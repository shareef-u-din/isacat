import { configureStore } from "@reduxjs/toolkit";
import { bundlesReducer } from "@/store/slices/bundles-slice";
import { productsReducer } from "@/store/slices/products-slice";

export function makeStore() {
  return configureStore({
    reducer: {
      bundles: bundlesReducer,
      products: productsReducer,
    },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
