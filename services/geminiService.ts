
import { GoogleGenAI, Type } from "@google/genai";
import { PromptType, PromptResult, GeneratedPrompt, CameraAngle, CameraMovement, TargetModel } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

const getModelInstructions = (targetModel: TargetModel): string => {
  switch (targetModel) {
    case TargetModel.MIDJOURNEY:
      return "Use Midjourney v6 syntax. Include parameters like --ar 16:9, --stylize, and --v 6.0 where appropriate. Use descriptive, artistic language.";
    case TargetModel.DALL_E_3:
      return "Use DALL-E 3 style: highly detailed, descriptive paragraphs that describe the entire scene, lighting, and mood as a cohesive narrative.";
    case TargetModel.STABLE_DIFFUSION:
      return "Use tag-based syntax with emphasis (parentheses) and weights. Include technical lighting and artist styles.";
    case TargetModel.FLUX:
      return "Use Flux-style prompting: focus on highly detailed natural language, accurate text rendering instructions, and complex composition descriptions.";
    case TargetModel.FLUX_2_4B_EDIT:
      return "Optimize for Flux-2 4b Edit. Prompts should be concise instructions directed at changing the image. Focus on direct commands while specifying what to preserve.";
    case TargetModel.QWEN:
      return "Optimize for Qwen's multimodal strengths. Use clear, structured descriptions of subjects and relationships between objects.";
    case TargetModel.QWEN_EDIT:
      return "Optimize for Qwen Edit. Focus on logical transformation descriptions. Describe the intended edit in detail.";
    case TargetModel.NANO_BANANA:
      return "Optimize for Gemini-native image generation. Focus on direct, punchy instructions with high-quality descriptors for textures and lighting.";
    case TargetModel.Z_IMAGE:
      return "Focus on photographic precision, sharp focus, and realistic material properties.";
    case TargetModel.SORA:
    case TargetModel.RUNWAY_GEN_3:
    case TargetModel.LUMA_DREAM_MACHINE:
    case TargetModel.VEO_3:
      return `Optimize for ${targetModel}. Focus on cinematic realism, fluid motion, and detailed environmental interactions.`;
    case TargetModel.WAN:
    case TargetModel.LTX_2:
      return `Optimize for ${targetModel}. Use descriptive motion paths and focus on physical accuracy in animations.`;
    case TargetModel.KANDINSKY:
      return "Optimize for Kandinsky Video. Use a blend of artistic and cinematic descriptions.";
    case TargetModel.PIKA_LABS:
      return "Use Pika-style syntax with motion parameters (e.g., -motion 4) and camera control keywords like -zoom, -pan, -tilt.";
    default:
      return `Optimize the output specifically for the ${targetModel} engine's strengths.`;
  }
};

export const generateAIPrompts = async (
  idea: string,
  type: PromptType,
  targetModel: TargetModel,
  count: number = 4,
  angle: CameraAngle = CameraAngle.AUTO,
  movement: CameraMovement = CameraMovement.STATIC,
  imageContent?: string // base64
): Promise<PromptResult> => {
  const model = "gemini-3-flash-preview";
  const angleDesc = angle !== CameraAngle.AUTO ? `The prompts MUST explicitly use a ${angle.replace(/-/g, ' ')} camera perspective.` : "Use varied, interesting camera angles.";
  
  let movementDesc = "";
  if (type === PromptType.TEXT_TO_VIDEO || type === PromptType.IMAGE_TO_VIDEO) {
    movementDesc = movement === CameraMovement.AUTO 
      ? "Use varied and cinematic camera movements appropriate for the scene's emotional tone." 
      : `For these video prompts, incorporate ${movement.replace(/-/g, ' ')} camera movement.`;
  } else {
    movementDesc = (movement !== CameraMovement.STATIC && movement !== CameraMovement.AUTO) 
      ? `Suggest dynamic composition that implies ${movement.replace(/-/g, ' ')} motion.` 
      : "";
  }

  const modelSpecificInstructions = getModelInstructions(targetModel);
  const isImageOutput = type === PromptType.TEXT_TO_IMAGE || type === PromptType.IMAGE_TO_IMAGE;

  const systemInstruction = `
    You are an expert AI Prompt Engineer.
    Target Model: ${targetModel}
    Optimization Instructions: ${modelSpecificInstructions}
    Generate ${count} distinct variations.
    Camera Angle: ${angleDesc}
    Camera Movement: ${movementDesc}
    Type: ${type}
    ${type === PromptType.IMAGE_TO_IMAGE ? 'Analyze reference image and use as base.' : ''}
    ${type === PromptType.IMAGE_TO_VIDEO ? 'Animate elements of the reference image.' : ''}
    Return JSON object with "prompts" array of {style, content, explanation}.
  `;

  const promptParts: any[] = [{ text: `User Idea: ${idea}` }];
  if (imageContent && (type === PromptType.IMAGE_TO_VIDEO || type === PromptType.IMAGE_TO_IMAGE)) {
    promptParts.push({ inlineData: { mimeType: 'image/jpeg', data: imageContent.split(',')[1] || imageContent } });
  }

  const response = await ai.models.generateContent({
    model,
    contents: { parts: promptParts },
    config: { systemInstruction, responseMimeType: "application/json" }
  });

  const parsed = JSON.parse(response.text || "{}");
  return {
    idea, type, targetModel, angle, movement, timestamp: Date.now(),
    prompts: (parsed.prompts || []).slice(0, count).map((p: any, index: number) => ({
      ...p, id: `p-${Date.now()}-${index}`
    }))
  };
};

export const refineAIPrompts = async (
  originalPrompt: string,
  newType: PromptType,
  newTargetModel: TargetModel,
  newAngle: CameraAngle,
  newMovement: CameraMovement,
  refinementInstructions: string,
  imageContent?: string
): Promise<PromptResult> => {
  const model = "gemini-3-flash-preview";
  const modelSpecificInstructions = getModelInstructions(newTargetModel);
  const angleDesc = newAngle !== CameraAngle.AUTO ? `MUST use a ${newAngle.replace(/-/g, ' ')} camera angle.` : "Maintain or improve the cinematic angle.";
  const movementDesc = (newType === PromptType.TEXT_TO_VIDEO || newType === PromptType.IMAGE_TO_VIDEO) 
    ? (newMovement === CameraMovement.AUTO ? "Add dynamic cinematic motion." : `Incorporate ${newMovement.replace(/-/g, ' ')} motion.`) 
    : "Maintain static or implied motion.";

  const systemInstruction = `
    You are an expert AI Prompt Engineer performing precise prompt refinement.
    
    Base Prompt to Refine: "${originalPrompt}"
    Refinement Goals: ${refinementInstructions}
    
    Constraint Checklist:
    - Target Model: ${newTargetModel}
    - Output Modality: ${newType}
    - Model Optimization: ${modelSpecificInstructions}
    - Cinematic Controls: ${angleDesc} | ${movementDesc}

    Task: Provide exactly ONE refined version of the base prompt. Do not transform it into a completely new idea; instead, improve its technical precision, descriptive quality, and adherence to the ${newTargetModel} syntax while respecting the user's refinement goals.
    
    ${imageContent && (newType === PromptType.IMAGE_TO_IMAGE || newType === PromptType.IMAGE_TO_VIDEO) ? 
      'Ground the refinement in the provided reference image visually.' : ''}

    Return JSON object with a "prompts" array containing exactly ONE {style, content, explanation} object.
  `;

  const promptParts: any[] = [{ text: "Refine the provided prompt base strictly adhering to the refinement instructions." }];
  if (imageContent && (newType === PromptType.IMAGE_TO_IMAGE || newType === PromptType.IMAGE_TO_VIDEO)) {
    promptParts.push({ inlineData: { mimeType: 'image/jpeg', data: imageContent.split(',')[1] || imageContent } });
  }

  const response = await ai.models.generateContent({
    model,
    contents: { parts: promptParts },
    config: { systemInstruction, responseMimeType: "application/json" }
  });

  const parsed = JSON.parse(response.text || "{}");
  return {
    idea: originalPrompt, type: newType, targetModel: newTargetModel, angle: newAngle, movement: newMovement, timestamp: Date.now(),
    prompts: (parsed.prompts || []).slice(0, 1).map((p: any, index: number) => ({
      ...p, id: `refine-${Date.now()}-${index}`
    }))
  };
};
