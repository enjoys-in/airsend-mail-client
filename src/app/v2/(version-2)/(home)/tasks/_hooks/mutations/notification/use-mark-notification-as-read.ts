import { useMutation, useQueryClient } from "@tanstack/react-query";
import markNotificationAsRead from "../../../_fetchers/notification/mark-notification-as-read";

function useMarkNotificationAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => markNotificationAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export default useMarkNotificationAsRead;
