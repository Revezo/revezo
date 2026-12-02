/* eslint-disable max-len -- dados gerados, com textos de licença em uma linha */
/**
 * Componentes de código aberto incluídos no app e as licenças deles.
 * Gerado a partir de node_modules; ao adicionar uma dependência, acrescente-a aqui.
 */

export type TipoLicenca = 'MIT' | 'Apache-2.0' | 'OFL-1.1';

export interface Componente {
  nome: string;
  versao: string;
  licenca: TipoLicenca;
  copyright: string;
}

export const COMPONENTES: Componente[] = [
  { nome: "crypto-js", versao: "4.2.0", licenca: "MIT", copyright: "Copyright (c) 2009-2013 Jeff Mott" },
  { nome: "expo", versao: "58.0.26", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-clipboard", versao: "58.0.4", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-constants", versao: "58.0.16", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-device", versao: "58.0.5", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-file-system", versao: "58.0.14", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-font", versao: "58.0.12", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-glass-effect", versao: "58.0.5", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "@expo-google-fonts/manrope", versao: "0.4.2", licenca: "MIT", copyright: "Copyright (c) 2020 Expo" },
  { nome: "@expo-google-fonts/sora", versao: "0.4.2", licenca: "MIT", copyright: "Copyright (c) 2020 Expo" },
  { nome: "expo-image", versao: "58.0.18", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-image-manipulator", versao: "58.0.16", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-image-picker", versao: "58.0.10", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-linear-gradient", versao: "58.0.4", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-linking", versao: "58.0.17", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-router", versao: "58.0.32", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-splash-screen", versao: "58.0.14", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-status-bar", versao: "58.0.5", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-symbols", versao: "58.0.5", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-system-ui", versao: "58.0.7", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "expo-web-browser", versao: "58.1.0", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "@expo/ui", versao: "58.0.29", licenca: "MIT", copyright: "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)" },
  { nome: "@expo/vector-icons", versao: "15.1.1", licenca: "MIT", copyright: "Copyright (c) 2015 Joel Arvidsson" },
  { nome: "Feather (ícones)", versao: "", licenca: "MIT", copyright: "Copyright (c) 2013-2017 Cole Bemis" },
  { nome: "firebase", versao: "12.19.0", licenca: "Apache-2.0", copyright: "Copyright Google LLC" },
  { nome: "Fonte Manrope", versao: "", licenca: "OFL-1.1", copyright: "Copyright 2018 The Manrope Project Authors (https://github.com/sharanda/manrope)" },
  { nome: "Fonte Sora", versao: "", licenca: "OFL-1.1", copyright: "Copyright 2019 The Sora Project Authors (https://github.com/sora-xor/sora-font)" },
  { nome: "react", versao: "19.3.0", licenca: "MIT", copyright: "Copyright (c) Meta Platforms, Inc. and affiliates." },
  { nome: "react-native", versao: "0.88.1", licenca: "MIT", copyright: "Copyright (c) Meta Platforms, Inc. and affiliates." },
  { nome: "@react-native-async-storage/async-storage", versao: "2.2.0", licenca: "MIT", copyright: "Copyright (c) 2015-present, Facebook, Inc." },
  { nome: "react-native-gesture-handler", versao: "3.3.0", licenca: "MIT", copyright: "Copyright (c) 2016 Software Mansion <swmansion.com>" },
  { nome: "react-native-keyboard-aware-scroll-view", versao: "0.9.5", licenca: "MIT", copyright: "Copyright (c) 2015 APSL" },
  { nome: "react-native-reanimated", versao: "4.7.1", licenca: "MIT", copyright: "Copyright (c) 2016 Software Mansion <swmansion.com>" },
  { nome: "react-native-safe-area-context", versao: "5.11.1", licenca: "MIT", copyright: "Copyright (c) 2019 Th3rd Wave" },
  { nome: "react-native-screens", versao: "4.30.1", licenca: "MIT", copyright: "Copyright (c) 2018 Software Mansion <swmansion.com>" },
  { nome: "react-native-svg", versao: "15.16.0", licenca: "MIT", copyright: "Copyright (c) [2015-2016] [Horcrux]" },
  { nome: "react-native-worklets", versao: "0.13.0", licenca: "MIT", copyright: "Copyright (c) 2024 Software Mansion <swmansion.com>" },
];

export const NOMES_LICENCAS: Record<TipoLicenca, string> = {
  MIT: 'Licença MIT',
  'Apache-2.0': 'Apache License 2.0',
  'OFL-1.1': 'SIL Open Font License 1.1',
};

/** Textos completos, mostrados uma vez cada (os avisos de copyright ficam em cada componente). */
export const TEXTOS_LICENCAS: Record<TipoLicenca, string> = {
  MIT: "Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.",
  'Apache-2.0':
    "Licensed under the Apache License, Version 2.0 (the \"License\"); you may not use this file except in compliance with the License. You may obtain a copy of the License at\n\nhttp://www.apache.org/licenses/LICENSE-2.0\n\nUnless required by applicable law or agreed to in writing, software distributed under the License is distributed on an \"AS IS\" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.",
  'OFL-1.1': "This Font Software is licensed under the SIL Open Font License, Version 1.1.\n\nThis license is copied below, and is also available with a FAQ at: https://scripts.sil.org/OFL\n\n\n-----------------------------------------------------------\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------\n\nPREAMBLE\nThe goals of the Open Font License (OFL) are to stimulate worldwide\ndevelopment of collaborative font projects, to support the font creation\nefforts of academic and linguistic communities, and to provide a free and\nopen framework in which fonts may be shared and improved in partnership\nwith others.\n\nThe OFL allows the licensed fonts to be used, studied, modified and\nredistributed freely as long as they are not sold by themselves. The\nfonts, including any derivative works, can be bundled, embedded, \nredistributed and/or sold with any software provided that any reserved\nnames are not used by derivative works. The fonts and derivatives,\nhowever, cannot be released under any other type of license. The\nrequirement for fonts to remain under this license does not apply\nto any document created using the fonts or their derivatives.\n\nDEFINITIONS\n\"Font Software\" refers to the set of files released by the Copyright\nHolder(s) under this license and clearly marked as such. This may\ninclude source files, build scripts and documentation.\n\n\"Reserved Font Name\" refers to any names specified as such after the\ncopyright statement(s).\n\n\"Original Version\" refers to the collection of Font Software components as\ndistributed by the Copyright Holder(s).\n\n\"Modified Version\" refers to any derivative made by adding to, deleting,\nor substituting -- in part or in whole -- any of the components of the\nOriginal Version, by changing formats or by porting the Font Software to a\nnew environment.\n\n\"Author\" refers to any designer, engineer, programmer, technical\nwriter or other person who contributed to the Font Software.\n\nPERMISSION & CONDITIONS\nPermission is hereby granted, free of charge, to any person obtaining\na copy of the Font Software, to use, study, copy, merge, embed, modify,\nredistribute, and sell modified and unmodified copies of the Font\nSoftware, subject to the following conditions:\n\n1) Neither the Font Software nor any of its individual components,\nin Original or Modified Versions, may be sold by itself.\n\n2) Original or Modified Versions of the Font Software may be bundled,\nredistributed and/or sold with any software, provided that each copy\ncontains the above copyright notice and this license. These can be\nincluded either as stand-alone text files, human-readable headers or\nin the appropriate machine-readable metadata fields within text or\nbinary files as long as those fields can be easily viewed by the user.\n\n3) No Modified Version of the Font Software may use the Reserved Font\nName(s) unless explicit written permission is granted by the corresponding\nCopyright Holder. This restriction only applies to the primary font name as\npresented to the users.\n\n4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font\nSoftware shall not be used to promote, endorse or advertise any\nModified Version, except to acknowledge the contribution(s) of the\nCopyright Holder(s) and the Author(s) or with their explicit written\npermission.\n\n5) The Font Software, modified or unmodified, in part or in whole,\nmust be distributed entirely under this license, and must not be\ndistributed under any other license. The requirement for fonts to\nremain under this license does not apply to any document created\nusing the Font Software.\n\nTERMINATION\nThis license becomes null and void if any of the above conditions are\nnot met.\n\nDISCLAIMER\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT\nOF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE\nCOPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,\nINCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL\nDAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING\nFROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM\nOTHER DEALINGS IN THE FONT SOFTWARE.",
};
