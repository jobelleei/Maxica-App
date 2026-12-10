import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const LOGO_ICON = require('../../assets/images/icon.png');
const MIN_CONFIDENCE = 0.75;
const MIN_CONFIDENCE_PERCENT = Math.round(MIN_CONFIDENCE * 100);

type WasteCategoryKey =
  | 'biodegradable'
  | 'cardboard'
  | 'glass'
  | 'metal'
  | 'paper'
  | 'plastic';

type WasteGuide = {
  displayName: string;
  environmentalImpact: string;
  disposalSteps: string[];
  sourceTitle: string;
  sourceUrl: string;
};

const WASTE_GUIDES: Record<WasteCategoryKey, WasteGuide> = {
  biodegradable: {
    displayName: 'Biodegradable Waste',
    environmentalImpact:
      'Organic waste can release methane when it decomposes in landfills. Composting helps reduce waste and return nutrients to the soil.',
    disposalSteps: [
      'Separate food scraps from other waste.',
      'Compost fruit peels and vegetable scraps.',
      'Add dry leaves to balance compost.',
      'Keep compost moist with proper airflow.',
      'Use a local composting program if available.',
      'Keep plastic out of compost bins.',
    ],
    sourceTitle: 'US EPA - Composting',
    sourceUrl: 'https://www.epa.gov/sustainable-management-food/composting',
  },
  cardboard: {
    displayName: 'Cardboard',
    environmentalImpact:
      'Discarded cardboard increases landfill waste and wastes reusable paper fibers. Recycling helps conserve natural resources and reduce waste.',
    disposalSteps: [
      'Reuse boxes for storage or packaging.',
      'Remove plastic and foam.',
      'Flatten boxes before recycling.',
      'Keep cardboard clean and dry.',
      'Bring it to a recycling center.',
    ],
    sourceTitle: 'US EPA - Frequent Questions on Recycling',
    sourceUrl: 'https://www.epa.gov/recycle/frequent-questions-recycling',
  },
  glass: {
    displayName: 'Glass',
    environmentalImpact:
      'Discarded glass adds to landfill waste and can cause injuries when broken. Recycling glass helps conserve raw materials and energy.',
    disposalSteps: [
      'Reuse clean glass jars and bottles.',
      'Rinse containers before recycling.',
      'Separate glass from other materials.',
      'Handle broken glass carefully.',
      'Bring accepted glass to a recycling center.',
    ],
    sourceTitle: 'US EPA - How Do I Recycle Common Recyclables?',
    sourceUrl: 'https://www.epa.gov/recycle/how-do-i-recycle-common-recyclables',
  },
  metal: {
    displayName: 'Metal',
    environmentalImpact:
      'Discarded metal wastes valuable materials and contributes to landfill waste. Recycling metal reduces the need for mining and energy-intensive production.',
    disposalSteps: [
      'Reuse metal containers when possible.',
      'Empty and rinse cans.',
      'Separate metal from other waste.',
      'Bring scrap metal to a recycling center.',
      'Handle sharp edges carefully.',
    ],
    sourceTitle: 'US EPA - How Do I Recycle Common Recyclables?',
    sourceUrl: 'https://www.epa.gov/recycle/how-do-i-recycle-common-recyclables',
  },
  paper: {
    displayName: 'Paper',
    environmentalImpact:
      'Paper production uses trees, water, and energy. When discarded in landfills, paper can contribute to waste buildup and methane emissions.',
    disposalSteps: [
      'Reuse paper with blank sides.',
      'Keep recyclable paper clean and dry.',
      'Separate it from food waste.',
      'Bring it to a recycling center.',
      'Dispose of contaminated paper properly.',
    ],
    sourceTitle: 'US EPA - Frequent Questions on Recycling',
    sourceUrl: 'https://www.epa.gov/recycle/frequent-questions-recycling',
  },
  plastic: {
    displayName: 'Plastic',
    environmentalImpact:
      'Plastic can remain in the environment for a long time. Improper disposal can pollute land and waterways and harm wildlife.',
    disposalSteps: [
      'Reuse safe plastic containers.',
      'Empty and rinse containers.',
      'Check which plastics are recyclable locally.',
      'Separate plastics from other waste.',
      'Never burn plastic waste.',
    ],
    sourceTitle: 'US EPA - How Do I Recycle Common Recyclables?',
    sourceUrl: 'https://www.epa.gov/recycle/how-do-i-recycle-common-recyclables',
  },
};

function normalizeLabel(label: string): string {
  return label.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function getWasteGuide(label: string): WasteGuide | undefined {
  const normalized = normalizeLabel(label);
  if (
    normalized.includes('biodegradable') ||
    normalized.includes('organic waste') ||
    normalized === 'organic'
  ) {
    return WASTE_GUIDES.biodegradable;
  }
  if (normalized.includes('cardboard')) return WASTE_GUIDES.cardboard;
  if (normalized.includes('glass')) return WASTE_GUIDES.glass;
  if (normalized.includes('metal')) return WASTE_GUIDES.metal;
  if (normalized.includes('paper')) return WASTE_GUIDES.paper;
  if (normalized.includes('plastic')) return WASTE_GUIDES.plastic;
  return undefined;
}

export default function ResultScreen() {
  const router = useRouter();
  const { imageUri, label, confidence, uncertain } = useLocalSearchParams<{
    imageUri: string;
    label: string;
    confidence: string;
    uncertain: string;
  }>();

  const detectedLabel = label || 'Unknown';
  const guide = getWasteGuide(detectedLabel);
  const confidenceValue = Number(confidence);
  const validConfidence =
    Number.isFinite(confidenceValue) &&
    confidenceValue >= 0 &&
    confidenceValue <= 1;
  const confidencePercent = validConfidence
    ? Math.round(confidenceValue * 100)
    : null;
  const passedThreshold = validConfidence && confidenceValue >= MIN_CONFIDENCE;
  const isUncertain =
    uncertain === 'true' || !validConfidence || !passedThreshold;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={30} color="#1A1A8C" />
        </Pressable>
        <View style={styles.logoBadge}>
          <Image source={LOGO_ICON} style={styles.logo} resizeMode="cover" />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.wasteImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text>No image available</Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.heading}>Identified Waste:</Text>
          <Text style={styles.value}>{guide?.displayName ?? detectedLabel}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Environmental Impact:</Text>
          <Text style={[styles.description, styles.environmentalImpactText]}>
            {guide?.environmentalImpact ??
              'Environmental information is not available for this category yet. Please verify the detected item.'}
          </Text>
        </View>

        <View style={[styles.section, styles.disposalSection]}>
          <Text style={styles.heading}>
            How to recycle or dispose of it properly:
          </Text>
          {guide ? (
            <View style={styles.bulletList}>
              {guide.disposalSteps.map((step, index) => (
                <View
                  style={styles.bulletRow}
                  key={`${guide.displayName}-${index}`}
                >
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.bulletText}>{step}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.description}>
              Disposal instructions are not available for this category yet.
              Check your local waste collection guidance.
            </Text>
          )}
        </View>

        <View style={styles.accuracyCard}>
          <Text style={styles.accuracyTitle}>Detection Accuracy Summary</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Detected item</Text>
            <Text style={styles.detailValue}>
              {guide?.displayName ?? detectedLabel}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Model confidence</Text>
            <Text style={styles.detailValue}>
              {confidencePercent !== null
                ? `${confidencePercent}%`
                : 'Unavailable'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Minimum threshold</Text>
            <Text style={styles.detailValue}>{MIN_CONFIDENCE_PERCENT}%</Text>
          </View>
          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                { width: `${confidencePercent ?? 0}%` },
              ]}
            />
          </View>
          <Text style={styles.summary}>
            {isUncertain
              ? 'Uncertain result: The model could not confidently identify this item. Please scan again using better lighting, a clear view of one item, and a steady camera.'
              : `Successful detection: The model confidence meets the minimum ${MIN_CONFIDENCE_PERCENT}% threshold. Please verify that the identified waste category is correct.`}
          </Text>
          <Text style={styles.note}>
            Model confidence is not the same as actual classification accuracy.
          </Text>
        </View>

        <Pressable
          style={styles.scanAgainButton}
          onPress={() => router.replace('/scan')}
        >
          <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
          <Text style={styles.scanAgainText}>Scan Again</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#DCEDFC' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  content: {
    paddingHorizontal: 28,
    paddingTop: 12,
    paddingBottom: 36,
    alignItems: 'stretch',
  },
  wasteImage: {
    width: '100%',
    aspectRatio: 0.95,
    borderRadius: 26,
    marginBottom: 18,
  },
  imagePlaceholder: {
    width: '100%',
    aspectRatio: 0.95,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  section: { marginBottom: 24, alignItems: 'center' },
  heading: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
    marginBottom: 8,
  },
  value: { fontSize: 17, color: '#111111', textAlign: 'center' },
  description: {
    fontSize: 16,
    lineHeight: 23,
    color: '#111111',
    textAlign: 'left',
  },
  environmentalImpactText: { textAlign: 'center' },
  disposalSection: { alignItems: 'stretch' },
  bulletList: { alignSelf: 'stretch', gap: 8 },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 2,
  },
  bullet: { width: 18, fontSize: 16, lineHeight: 23, color: '#111111' },
  bulletText: { flex: 1, fontSize: 16, lineHeight: 23, color: '#111111' },
  accuracyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginBottom: 24,
  },
  accuracyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A8C',
    textAlign: 'center',
    marginBottom: 18,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  detailLabel: { fontSize: 14, color: '#555555', flexShrink: 1 },
  detailValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111111',
    flexShrink: 1,
    textAlign: 'right',
  },
  progressBackground: {
    height: 10,
    borderRadius: 10,
    backgroundColor: '#E5E5E5',
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: 14,
  },
  progressFill: { height: '100%', backgroundColor: '#1A1A8C', borderRadius: 10 },
  summary: { fontSize: 14, lineHeight: 21, color: '#222222' },
  note: { fontSize: 12, lineHeight: 18, color: '#666666', marginTop: 10 },
  scanAgainButton: {
    backgroundColor: '#1A1A8C',
    borderRadius: 999,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  scanAgainText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});