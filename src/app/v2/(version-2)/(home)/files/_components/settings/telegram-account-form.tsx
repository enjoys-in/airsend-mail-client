import { createTelegramAccountSchema, type CreateTelegramAccountSchema } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useCreateTelegramAccount } from "@/app/v2/(version-2)/(home)/files/_hooks/useCreateAccount";
import { StorageApiError, useDetectChats, type DetectChatsResult } from "@/app/v2/(version-2)/(home)/files/_hooks/useStorageEdit";
import { FieldError } from "@/app/v2/(version-2)/(home)/files/_components/common/field-error";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { BotCheck, ChatTypeSelector, TelegramChatPicker } from "./telegram-chat-picker";
import { TelegramAppFields } from "./telegram-app-fields";

type TelegramAccountFormProps = {
	onSuccess: () => void;
	onCancel: () => void;
};

type FieldName = "botToken" | "chatId" | "chatType" | "apiId" | "apiHash";
const FIELDS: FieldName[] = ["botToken", "chatId", "chatType", "apiId", "apiHash"];

export function TelegramAccountForm({ onSuccess, onCancel }: TelegramAccountFormProps) {
	const { mutateAsync: createAccount, isPending: isLoading } = useCreateTelegramAccount();
	const detect = useDetectChats();
	const [detected, setDetected] = useState<DetectChatsResult | null>(null);
	const [error, setError] = useState<string | null>(null);

	const {
		register,
		handleSubmit,
		setValue,
		watch,
		setError: setFieldError,
		clearErrors,
		formState: { errors },
	} = useForm<CreateTelegramAccountSchema>({
		resolver: zodResolver(createTelegramAccountSchema),
		defaultValues: { botToken: "", chatId: "", nickname: "", chatType: undefined, apiId: "", apiHash: "" },
	});
	const botToken = watch("botToken");
	const chatId = watch("chatId");
	const chatType = watch("chatType");
	const apiId = watch("apiId") ?? "";
	const apiHash = watch("apiHash") ?? "";

	/** A server error about one field goes under that field; anything else above the buttons. */
	const showError = (err: unknown) => {
		if (err instanceof StorageApiError && err.field && FIELDS.includes(err.field as FieldName)) {
			setFieldError(err.field as FieldName, { message: err.message });
			return;
		}
		setError(err instanceof Error ? err.message : "An unexpected error occurred");
	};

	// The token check and the chat list are one call (it answers with the bot's @username).
	const findChats = () => {
		setError(null);
		clearErrors("botToken");
		detect.mutate(
			{ botToken: botToken.trim() },
			{ onSuccess: setDetected, onError: err => (setDetected(null), showError(err)) }
		);
	};

	const onSubmit = async (formData: CreateTelegramAccountSchema) => {
		setError(null);
		try {
			await createAccount({
				...formData,
				apiId: formData.apiId?.trim() || undefined,
				apiHash: formData.apiHash?.trim() || undefined,
			});
			onSuccess();
		} catch (err) {
			showError(err);
		}
	};

	const busy = isLoading;

	return (
		<form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
			<div className="space-y-2">
				<Label htmlFor="botToken">Bot Token</Label>
				<div className="flex gap-2">
					<Input
						id="botToken"
						type="password"
						autoComplete="off"
						placeholder="123456789:AAH..."
						{...register("botToken", { onChange: () => setDetected(null) })}
						disabled={busy}
					/>
					<Button
						type="button"
						variant="outline"
						className="shrink-0 rounded-lg"
						onClick={findChats}
						disabled={busy || detect.isPending || !botToken.trim()}
					>
						{detect.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
						Check
					</Button>
				</div>
				<p className="text-muted-foreground text-xs">
					Create a bot with @BotFather and paste the token it gives you. It is stored encrypted.
				</p>
				<BotCheck result={detected} />
				<FieldError error={errors.botToken?.message} />
			</div>

			<ChatTypeSelector
				value={chatType}
				onChange={value => (setValue("chatType", value), clearErrors("chatType"))}
				error={errors.chatType?.message}
				disabled={busy}
			/>

			<TelegramChatPicker
				chatType={chatType}
				chatId={chatId}
				onChatId={value => (setValue("chatId", value, { shouldValidate: !!errors.chatId }), clearErrors("chatId"))}
				onChatType={value => setValue("chatType", value)}
				result={detected}
				finding={detect.isPending}
				onFind={findChats}
				canFind={!!botToken.trim()}
				error={errors.chatId?.message}
				disabled={busy}
			/>

			<TelegramAppFields
				apiId={apiId}
				apiHash={apiHash}
				onApiId={value => (setValue("apiId", value), clearErrors("apiId"))}
				onApiHash={value => (setValue("apiHash", value), clearErrors("apiHash"))}
				errors={{ apiId: errors.apiId?.message, apiHash: errors.apiHash?.message }}
				disabled={busy}
			/>

			<div className="space-y-2">
				<Label htmlFor="telegram-nickname">Account Nickname (Optional)</Label>
				<Input
					id="telegram-nickname"
					type="text"
					placeholder="Team files on Telegram"
					{...register("nickname")}
					disabled={busy}
				/>
				<FieldError error={errors.nickname?.message} />
			</div>

			{error && (
				<div role="alert" className="bg-destructive/15 rounded-md p-3">
					<p className="text-destructive text-sm">{error}</p>
				</div>
			)}

			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
					Cancel
				</Button>
				<Button type="submit" disabled={busy}>
					{isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
					Add Telegram Account
				</Button>
			</div>
		</form>
	);
}
