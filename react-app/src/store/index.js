import { legacy_createStore as createStore, applyMiddleware } from "redux";
import { thunk } from "redux-thunk";
import { api } from "./api";

function reducer(state = {}, action) {
  switch (action.type) {
    case "session":
      return { user: action.user };
    case "directory":
      return state.user?.id === action.id ? { ...state, ...action.payload } : state;
    case "profile":
      return { ...state, user: action.user };
    default:
      return state;
  }
}

export const store = createStore(reducer, applyMiddleware(thunk));
export const session = user => ({ type: "session", user });
export const refreshDirectory = () => async (dispatch, getState) => {
  const id = getState().user?.id;
  const [{ servers }, { friendships }] = await Promise.all([api("/servers/"), api("/friendships/")]);
  dispatch({ type: "directory", id, payload: { servers, friends: friendships } });
};
