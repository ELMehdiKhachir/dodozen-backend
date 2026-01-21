import { Injectable } from '@nestjs/common';

@Injectable()
export class AiService {
  async generateInsight(prompt: string): Promise<string> {
    // TODO: Simulate OpenAI call or integrate real OpenAI API
    return `Simulated AI response for prompt: ${prompt}`;
  }
}
