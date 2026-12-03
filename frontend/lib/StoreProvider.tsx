"use client";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {useState, type ReactNode} from "react";
import {api} from "./api";
export default function StoreProvider({children}:{children:ReactNode}) {
  const [store] = useState(() => configureStore({
    reducer: {[api.reducerPath]:api.reducer},
    middleware: getDefault => getDefault().concat(api.middleware)
  }));
  return <Provider store={store}>{children}</Provider>;
}
