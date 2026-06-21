import React, { useState } from 'react';
import {
  Platform,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Quest } from '../types/quest';
import { DailyQuest } from '../types/dailyQuest';

interface Props {
  visible: boolean;
  quests: Quest[];
  dailyQuests?: DailyQuest[];
  trackedQuestId: string | null;
  onTrack: (questId: string | null) => void;
  onClose: () => void;
}

interface ChainGroup {
  chainId: string;
  chainTitle: string;
  quests: Quest[];
}

function groupByChain(quests: Quest[]): { standalone: Quest[]; chains: ChainGroup[] } {
  const chainMap: Record<string, Quest[]> = {};
  const standalone: Quest[] = [];

  for (const q of quests) {
    if (q.chain) {
      if (!chainMap[q.chain]) chainMap[q.chain] = [];
      chainMap[q.chain].push(q);
    } else {
      standalone.push(q);
    }
  }

  const chains: ChainGroup[] = Object.entries(chainMap).map(([chainId, chainQuests]) => {
    const titleQuest = chainQuests.find((q) => q.chainTitle);
    return {
      chainId,
      chainTitle: titleQuest?.chainTitle || chainId,
      quests: chainQuests,
    };
  });

  return { standalone, chains };
}

export default function QuestLog({ visible, quests, dailyQuests = [], trackedQuestId, onTrack, onClose }: Props) {
  if (!visible) return null;

  const nonDaily = quests.filter((q) => !q.isDaily);

  // Group all non-daily quests by chain first
  const allGrouped = groupByChain(nonDaily);

  // A chain is "active" if any quest in it is active, otherwise "completed"
  const activeChains = allGrouped.chains.filter(
    (c) => c.quests.some((q) => q.status === 'active')
  );
  const completedChains = allGrouped.chains.filter(
    (c) => c.quests.every((q) => q.status === 'completed')
  );
  const activeStandalone = allGrouped.standalone.filter((q) => q.status === 'active');
  const completedStandalone = allGrouped.standalone.filter((q) => q.status === 'completed');

  const content = (
    <View style={styles.overlay}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerText}>Quest Log</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>X</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollArea}>
          {/* Active Quests */}
          <Text style={styles.sectionTitle}>Active Quests</Text>
          {activeChains.map((chain) => (
            <QuestChain
              key={chain.chainId}
              chain={chain}
              trackedQuestId={trackedQuestId}
              onTrack={onTrack}
            />
          ))}
          {activeStandalone.map((quest) => (
            <QuestEntry
              key={quest.id}
              quest={quest}
              isTracked={trackedQuestId === quest.id}
              onTrack={onTrack}
            />
          ))}
          {activeChains.length === 0 && activeStandalone.length === 0 && (
            <Text style={styles.emptyText}>No active quests</Text>
          )}

          {/* Daily Quests */}
          <Text style={[styles.sectionTitle, styles.sectionSpacing]}>Daily Quests</Text>
          {dailyQuests.length > 0 ? (
            dailyQuests.map((quest) => (
              <DailyQuestEntry
                key={quest.id}
                quest={quest}
                isTracked={trackedQuestId === quest.id}
                onTrack={onTrack}
              />
            ))
          ) : (
            <Text style={styles.emptyText}>No daily quests available</Text>
          )}

          {/* Completed Quests */}
          {(completedChains.length > 0 || completedStandalone.length > 0) && (
            <>
              <Text style={[styles.sectionTitle, styles.sectionSpacing]}>Completed</Text>
              {completedChains.map((chain) => (
                <QuestChain key={chain.chainId} chain={chain} completed />
              ))}
              {completedStandalone.map((quest) => (
                <QuestEntry key={quest.id} quest={quest} />
              ))}
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );

  if (Platform.OS === 'web') {
    return content;
  }

  return (
    <Modal transparent animationType="fade" visible={visible}>
      {content}
    </Modal>
  );
}

function QuestChain({
  chain,
  completed,
  trackedQuestId,
  onTrack,
}: {
  chain: ChainGroup;
  completed?: boolean;
  trackedQuestId?: string | null;
  onTrack?: (questId: string | null) => void;
}) {
  const [expanded, setExpanded] = useState(!completed);
  const [showPrevious, setShowPrevious] = useState(false);

  const doneCount = chain.quests.filter((q) => q.status === 'completed').length;
  const totalCount = chain.quests.length;

  const activeQuests = chain.quests.filter((q) => q.status === 'active');
  const completedQuests = chain.quests.filter((q) => q.status === 'completed');
  const isFullyCompleted = completed || activeQuests.length === 0;

  return (
    <View style={[styles.chainContainer, isFullyCompleted && styles.chainCompleted]}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setExpanded(!expanded)}
        style={styles.chainHeader}
      >
        <Text style={styles.chainArrow}>{expanded ? '\u25BC' : '\u25B6'}</Text>
        <Text style={[styles.chainTitle, isFullyCompleted && styles.chainTitleCompleted]}>
          {chain.chainTitle}
        </Text>
        <Text style={styles.chainCount}>{doneCount}/{totalCount}</Text>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.chainQuests}>
          {/* Active quests shown directly */}
          {activeQuests.map((quest) => (
            <QuestEntry
              key={quest.id}
              quest={quest}
              isTracked={trackedQuestId === quest.id}
              onTrack={onTrack}
            />
          ))}

          {/* For fully completed chains, show all quests */}
          {isFullyCompleted && completedQuests.map((quest) => (
            <QuestEntry key={quest.id} quest={quest} />
          ))}

          {/* For active chains with completed quests, show collapsible previous section */}
          {!isFullyCompleted && completedQuests.length > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setShowPrevious(!showPrevious)}
              style={styles.previousHeader}
            >
              <Text style={styles.previousArrow}>{showPrevious ? '\u25BC' : '\u25B6'}</Text>
              <Text style={styles.previousText}>
                Previous ({completedQuests.length})
              </Text>
            </TouchableOpacity>
          )}
          {!isFullyCompleted && showPrevious && completedQuests.map((quest) => (
            <QuestEntry key={quest.id} quest={quest} />
          ))}
        </View>
      )}
    </View>
  );
}

function DailyQuestEntry({
  quest,
  isTracked,
  onTrack,
}: {
  quest: DailyQuest;
  isTracked?: boolean;
  onTrack?: (questId: string | null) => void;
}) {
  const currentTierIndex = quest.currentTier < quest.tiers.length ? quest.currentTier : quest.tiers.length - 1;
  const currentTarget = quest.tiers[currentTierIndex].target;
  const progress = quest.completed
    ? 1
    : Math.min(quest.progress / currentTarget, 1);

  const progressLabel = quest.type === 'walk'
    ? `${quest.progress.toLocaleString()} / ${currentTarget.toLocaleString()} steps`
    : `${quest.progress} / ${currentTarget} wins`;

  return (
    <View style={[styles.questEntry, quest.completed && styles.questCompleted, isTracked && styles.questTracked]}>
      <View style={styles.questHeader}>
        <Text style={[styles.questTitle, quest.completed && styles.questTitleCompleted]}>
          {quest.title}
        </Text>
        {quest.completed && <Text style={styles.completedBadge}>DONE</Text>}
        {isTracked && <Text style={styles.trackedBadge}>TRACKED</Text>}
      </View>

      <Text style={styles.dailyDescription}>{quest.description}</Text>

      {/* Tier indicators */}
      <View style={styles.tierRow}>
        {quest.tiers.map((tier, i) => {
          const tierDone = i < quest.currentTier;
          const tierActive = i === quest.currentTier && !quest.completed;
          return (
            <View
              key={i}
              style={[
                styles.tierBadge,
                tierDone && styles.tierBadgeDone,
                tierActive && styles.tierBadgeActive,
              ]}
            >
              <Text style={[
                styles.tierBadgeText,
                tierDone && styles.tierBadgeTextDone,
                tierActive && styles.tierBadgeTextActive,
              ]}>
                {tierDone ? '\u2713' : `${tier.rewardMB} MB`}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Progress bar for current tier */}
      {!quest.completed && (
        <View style={styles.progressSection}>
          <View style={styles.progressBarBg}>
            <View style={[
              styles.progressBarFill,
              { width: `${progress * 100}%` },
            ]} />
          </View>
          <Text style={styles.progressText}>{progressLabel}</Text>
        </View>
      )}

      {/* Track button for incomplete daily quests */}
      {!quest.completed && onTrack && (
        <TouchableOpacity
          style={[styles.trackButton, isTracked && styles.trackButtonActive]}
          onPress={() => onTrack(isTracked ? null : quest.id)}
        >
          <Text style={[styles.trackButtonText, isTracked && styles.trackButtonTextActive]}>
            {isTracked ? 'Untrack' : 'Track'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function QuestEntry({
  quest,
  isTracked,
  onTrack,
}: {
  quest: Quest;
  isTracked?: boolean;
  onTrack?: (questId: string | null) => void;
}) {
  const [collapsed, setCollapsed] = useState(true);
  const isCompleted = quest.status === 'completed';
  const isActive = quest.status === 'active';
  const hasObjective = quest.objective.target > 0;
  const progress = quest.objective.target > 0
    ? Math.min(quest.objective.current / quest.objective.target, 1)
    : 1;

  const objectiveLabel =
    quest.objective.type === 'walk'
      ? `${quest.objective.current} / ${quest.objective.target} steps`
      : quest.objective.type === 'purchase'
      ? 'Visit the Harbour Shop'
      : quest.objective.type === 'ship_count'
      ? `${quest.objective.current} / ${quest.objective.target} ships`
      : `${quest.objective.current} / ${quest.objective.target} wins`;

  const rewardLabel = quest.reward.pirateId
    ? `Recruit: ${quest.reward.pirateId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`
    : quest.reward.monsterBucks
    ? `${quest.reward.monsterBucks} Monster Bucks`
    : '';

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => setCollapsed(!collapsed)}
      style={[
        styles.questEntry,
        isCompleted && styles.questCompleted,
        isTracked && styles.questTracked,
      ]}
    >
      <View style={styles.questHeader}>
        <Text style={[styles.questTitle, isCompleted && styles.questTitleCompleted]}>
          {quest.title}{quest.completionCount ? ` (\u00d7${quest.completionCount})` : ''}
        </Text>
        {isCompleted && <Text style={styles.completedBadge}>DONE</Text>}
        {isTracked && <Text style={styles.trackedBadge}>TRACKED</Text>}
      </View>

      {/* Progress bar - always visible for active, only expanded for completed */}
      {hasObjective && (!isCompleted || !collapsed) && (
        <View style={styles.progressSection}>
          <View style={styles.progressBarBg}>
            <View style={[
              styles.progressBarFill,
              { width: `${progress * 100}%` },
              isCompleted && styles.progressBarCompleted,
            ]} />
          </View>
          <Text style={styles.progressText}>
            {isCompleted ? 'Complete' : objectiveLabel}
          </Text>
        </View>
      )}

      {/* Expanded details */}
      {!collapsed && (
        <>
          {quest.giver && (
            <Text style={styles.questGiver}>From: {quest.giver}</Text>
          )}

          {quest.story && (
            <Text style={styles.questStory}>{quest.story}</Text>
          )}

          <Text style={styles.questDesc}>{quest.description}</Text>

          {rewardLabel !== '' && (
            <Text style={styles.rewardText}>Reward: {rewardLabel}</Text>
          )}

          {/* Track/untrack button for active quests with objectives or purchase quests */}
          {isActive && (hasObjective || quest.objective.type === 'purchase' || quest.objective.type === 'ship_count') && onTrack && (
            <TouchableOpacity
              style={[styles.trackButton, isTracked && styles.trackButtonActive]}
              onPress={(e) => {
                e.stopPropagation();
                onTrack(isTracked ? null : quest.id);
              }}
            >
              <Text style={[styles.trackButtonText, isTracked && styles.trackButtonTextActive]}>
                {isTracked ? 'Untrack' : 'Track'}
              </Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...Platform.select({
      web: {
        position: 'absolute' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
      },
      default: {
        flex: 1,
      },
    }),
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  container: {
    backgroundColor: '#16213e',
    borderRadius: 16,
    width: '100%',
    maxHeight: '85%',
    borderWidth: 2,
    borderColor: '#d4af37',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#0f3460',
  },
  headerText: {
    color: '#d4af37',
    fontSize: 22,
    fontWeight: 'bold',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0f3460',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  scrollArea: {
    padding: 16,
  },
  sectionTitle: {
    color: '#a0a0a0',
    fontSize: 13,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  sectionSpacing: {
    marginTop: 16,
  },
  emptyText: {
    color: '#555',
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 4,
  },
  // Chain styles
  chainContainer: {
    backgroundColor: '#0a1e3d',
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1a5276',
    overflow: 'hidden',
  },
  chainCompleted: {
    opacity: 0.7,
    borderColor: '#333',
  },
  chainHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
  },
  chainArrow: {
    color: '#d4af37',
    fontSize: 12,
    width: 16,
  },
  chainTitle: {
    color: '#d4af37',
    fontSize: 15,
    fontWeight: 'bold',
    flex: 1,
  },
  chainTitleCompleted: {
    color: '#8a7a3a',
  },
  chainCount: {
    color: '#888',
    fontSize: 12,
  },
  chainQuests: {
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  previousHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    gap: 6,
    marginBottom: 4,
  },
  previousArrow: {
    color: '#666',
    fontSize: 10,
    width: 14,
  },
  previousText: {
    color: '#666',
    fontSize: 12,
    fontStyle: 'italic',
  },
  // Quest entry styles
  questEntry: {
    backgroundColor: '#0f3460',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1a5276',
  },
  questCompleted: {
    opacity: 0.7,
    borderColor: '#333',
  },
  questTracked: {
    borderColor: '#2ecc71',
    borderWidth: 2,
  },
  questHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  questTitle: {
    color: '#d4af37',
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
  },
  questTitleCompleted: {
    color: '#8a7a3a',
  },
  completedBadge: {
    color: '#2ecc71',
    fontSize: 11,
    fontWeight: 'bold',
    backgroundColor: 'rgba(46, 204, 113, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  trackedBadge: {
    color: '#2ecc71',
    fontSize: 11,
    fontWeight: 'bold',
    backgroundColor: 'rgba(46, 204, 113, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  questGiver: {
    color: '#888',
    fontSize: 12,
    marginBottom: 6,
  },
  questStory: {
    color: '#c0c0c0',
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  questDesc: {
    color: '#e0e0e0',
    fontSize: 13,
    marginBottom: 8,
  },
  progressSection: {
    marginBottom: 6,
  },
  progressBarBg: {
    height: 10,
    backgroundColor: '#333',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2ecc71',
    borderRadius: 5,
  },
  progressBarCompleted: {
    backgroundColor: '#666',
  },
  progressText: {
    color: '#a0a0a0',
    fontSize: 11,
    textAlign: 'right',
  },
  rewardText: {
    color: '#d4af37',
    fontSize: 12,
    marginBottom: 8,
  },
  trackButton: {
    backgroundColor: '#1a3a4a',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a5a6b',
  },
  trackButtonActive: {
    backgroundColor: 'rgba(46, 204, 113, 0.15)',
    borderColor: '#2ecc71',
  },
  trackButtonText: {
    color: '#e0e0e0',
    fontSize: 13,
    fontWeight: 'bold',
  },
  trackButtonTextActive: {
    color: '#2ecc71',
  },
  // Daily quest styles
  dailyDescription: {
    color: '#a0a0a0',
    fontSize: 12,
    marginBottom: 8,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  tierBadge: {
    flex: 1,
    backgroundColor: '#1a2a4a',
    borderRadius: 6,
    paddingVertical: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  tierBadgeDone: {
    backgroundColor: 'rgba(46, 204, 113, 0.15)',
    borderColor: '#2ecc71',
  },
  tierBadgeActive: {
    borderColor: '#d4af37',
  },
  tierBadgeText: {
    color: '#666',
    fontSize: 11,
    fontWeight: 'bold',
  },
  tierBadgeTextDone: {
    color: '#2ecc71',
  },
  tierBadgeTextActive: {
    color: '#d4af37',
  },
});
