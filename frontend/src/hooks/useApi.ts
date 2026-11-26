import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { chatApi, documentApi, spaceApi } from "../services/api";

export const spaceKeys = ["knowledge-spaces"];

export function useSpaces() {
  return useQuery({ queryKey: spaceKeys, queryFn: spaceApi.list });
}

export function useCreateSpace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: spaceApi.create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: spaceKeys }),
  });
}

export function useDocuments(spaceId: string) {
  return useQuery({
    queryKey: ["documents", spaceId],
    queryFn: () => documentApi.list(spaceId),
    enabled: Boolean(spaceId),
  });
}

export function useChats() {
  return useQuery({ queryKey: ["chats"], queryFn: chatApi.list });
}

export function useMessages(chatId: string) {
  return useQuery({
    queryKey: ["messages", chatId],
    queryFn: () => chatApi.messages(chatId),
    enabled: Boolean(chatId),
  });
}
