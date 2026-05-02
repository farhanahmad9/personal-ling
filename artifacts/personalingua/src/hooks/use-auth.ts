import { useEffect, useState } from "react";
import { useInitializeUser, useGetMe } from "@workspace/api-client-react";

export function useAuth() {
  const [userId, setUserId] = useState<string | null>(
    localStorage.getItem("personalingua_user_id")
  );

  const initUser = useInitializeUser();

  useEffect(() => {
    if (!userId) {
      initUser.mutate({ data: {} }, {
        onSuccess: (data) => {
          setUserId(data.id);
          localStorage.setItem("personalingua_user_id", data.id);
        }
      });
    }
  }, [userId]);

  return { userId, isInitializing: initUser.isPending };
}
