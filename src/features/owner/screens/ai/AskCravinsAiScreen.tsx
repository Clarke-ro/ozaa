import { makeStyles } from '@/ui/makeStyles';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MessageSquare } from 'lucide-react-native';
import { api } from '@/lib/api';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { DeskCard, IconTile, toast } from '../../kit';

// Starter questions, by their en.json keys under ownerAi.
const SUGGESTIONS = ['suggestLoved', 'suggestRepeat', 'suggestSpeed', 'suggestMood'] as const;

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  suggestions?: string[];
}

export function AskCravinsAiScreen({ venueId }: { venueId: string }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const [question, setQuestion] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: t('ownerAi.welcome'),
      suggestions: SUGGESTIONS.map((key) => t(`ownerAi.${key}`)),
    },
  ]);

  const askMutation = useMutation({
    mutationFn: (q: string) => api.ownerAskFeedbackAi(venueId, { question: q }),
    onSuccess: (data, q) => {
      setPendingQuestion(null);
      setMessages((curr) => [
        ...curr,
        {
          id: 'user_' + Date.now(),
          sender: 'user',
          text: q,
        },
        {
          id: 'ai_' + Date.now(),
          sender: 'assistant',
          text: data.reply,
          suggestions: data.suggestions,
        },
      ]);
      setQuestion('');
    },
    onError: () => {
      setPendingQuestion(null);
      toast.error(t('ownerAi.failed'));
    },
  });

  const handleSend = (qToSend?: string) => {
    const q = (qToSend ?? question).trim();
    if (!q || askMutation.isPending) return;
    setPendingQuestion(q);
    if (!qToSend) setQuestion('');
    askMutation.mutate(q);
  };

  return (
    <View style={styles.container}>
      <DeskCard style={styles.card}>
        <View style={styles.header}>
          <IconTile icon={MessageSquare} tone="tint" size={36} />
          <View style={{ flex: 1 }}>
            <Text variant="title">{t('ownerAi.title')}</Text>
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerAi.lead')}
            </Text>
          </View>
        </View>

        {/* Chat Stream */}
        <ScrollView style={styles.chatScroll} contentContainerStyle={styles.chatContent}>
          {messages.map((msg) => {
            const isAi = msg.sender === 'assistant';
            return (
              <View key={msg.id} style={[styles.msgRow, isAi ? styles.msgLeft : styles.msgRight]}>
                <View
                  style={[
                    styles.bubble,
                    isAi
                      ? [styles.bubbleAi, { backgroundColor: theme.wash, borderColor: theme.line }]
                      : [styles.bubbleUser, { backgroundColor: theme.fill }],
                  ]}
                >
                  <Text
                    variant="body"
                    style={{
                      color: isAi ? theme.text : theme.onFill,
                      lineHeight: 22,
                    }}
                  >
                    {msg.text}
                  </Text>
                </View>

                {/* Suggested question chips */}
                {isAi && msg.suggestions && msg.suggestions.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {msg.suggestions.map((s) => (
                      <Pressable
                        key={s}
                        accessibilityRole="button"
                        accessibilityLabel={s}
                        disabled={askMutation.isPending}
                        onPress={() => handleSend(s)}
                        style={[
                          styles.suggestChip,
                          { borderColor: theme.line, backgroundColor: theme.surface },
                          askMutation.isPending && { opacity: 0.5 },
                        ]}
                      >
                        <Text variant="caption" style={{ color: theme.fill, fontWeight: '600' }}>
                          {s}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
          {pendingQuestion ? (
            <View style={[styles.msgRow, styles.msgRight]}>
              <View style={[styles.bubble, styles.bubbleUser, { backgroundColor: theme.fill }]}>
                <Text variant="body" style={{ color: theme.onFill, lineHeight: 22 }}>
                  {pendingQuestion}
                </Text>
              </View>
            </View>
          ) : null}
          {askMutation.isPending ? (
            <View style={[styles.msgRow, styles.msgLeft]}>
              <View
                style={[
                  styles.bubble,
                  styles.bubbleAi,
                  { backgroundColor: theme.wash, borderColor: theme.line },
                ]}
              >
                <Text variant="caption" style={{ color: theme.muted }}>
                  {t('ownerAi.thinking')}
                </Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Input Bar */}
        <View style={styles.inputBar}>
          <TextField
            value={question}
            onChangeText={setQuestion}
            placeholder={t('ownerAi.placeholder')}
            placeholderTextColor={theme.meta}
            onSubmitEditing={() => handleSend()}
            style={[styles.input, { borderColor: theme.line, color: theme.text }]}
          />
          <Button
            label={t('ownerAi.ask')}
            tone="primary"
            onPress={() => handleSend()}
            loading={askMutation.isPending}
            disabled={!question.trim()}
          />
        </View>
        {askMutation.isError ? (
          <Text variant="caption" accessibilityRole="alert" style={{ color: theme.error }}>
            {t('ownerAi.failed')}
          </Text>
        ) : null}
      </DeskCard>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    gap: tokens.space[4],
  },
  card: {
    padding: tokens.space[4],
    gap: tokens.space[3],
    minHeight: 460,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingBottom: tokens.space[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.line,
  },
  chatScroll: {
    flex: 1,
    maxHeight: 380,
  },
  chatContent: {
    gap: tokens.space[3],
    paddingVertical: tokens.space[2],
  },
  msgRow: {
    gap: tokens.space[2],
  },
  msgLeft: {
    alignItems: 'flex-start',
    maxWidth: '85%',
  },
  msgRight: {
    alignItems: 'flex-end',
    alignSelf: 'flex-end',
    maxWidth: '85%',
  },
  bubble: {
    padding: tokens.space[3],
    borderRadius: tokens.radius.md,
  },
  bubbleAi: {
    borderWidth: 1,
  },
  bubbleUser: {
    borderBottomRightRadius: 2,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space[1],
    marginTop: 4,
  },
  suggestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: tokens.radius.full,
    borderWidth: 1,
  },
  inputBar: {
    flexDirection: 'row',
    gap: tokens.space[2],
    paddingTop: tokens.space[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.line,
  },
  input: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: tokens.radius.md,
    paddingHorizontal: tokens.space[3],
    backgroundColor: theme.surface,
    fontSize: 14,
  },
}));
